package main

import (
	"context"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
)

//go:embed db/schema.sql
var schemaSQL string

var pool *pgxpool.Pool

// ── Models ────────────────────────────────────────────────────────────────────

type Workspace struct {
	ID                 string    `json:"id"`
	Name               string    `json:"name"`
	PaperosWorkspaceID string    `json:"paperosWorkspaceId"`
	TotalAuthorized    int64     `json:"totalAuthorized"`
	Notes              string    `json:"notes"`
	CreatedAt          time.Time `json:"createdAt"`
	UpdatedAt          time.Time `json:"updatedAt"`
}

type ShareClass struct {
	ID              string    `json:"id"`
	WorkspaceID     string    `json:"workspaceId"`
	Name            string    `json:"name"`
	ClassType       string    `json:"classType"`
	Authorized      int64     `json:"authorized"`
	LiquidationPref float64   `json:"liquidationPref"`
	Seniority       int       `json:"seniority"`
	Notes           string    `json:"notes"`
	CreatedAt       time.Time `json:"createdAt"`
	UpdatedAt       time.Time `json:"updatedAt"`
}

type Round struct {
	ID            string    `json:"id"`
	WorkspaceID   string    `json:"workspaceId"`
	Name          string    `json:"name"`
	RoundType     string    `json:"roundType"`
	CloseDate     *string   `json:"closeDate"`
	PreMoney      *float64  `json:"preMoney"`
	PostMoney     *float64  `json:"postMoney"`
	PricePerShare *float64  `json:"pricePerShare"`
	Notes         string    `json:"notes"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`
}

type Stakeholder struct {
	ID              string    `json:"id"`
	WorkspaceID     string    `json:"workspaceId"`
	Name            string    `json:"name"`
	Email           string    `json:"email"`
	StakeholderType string    `json:"stakeholderType"`
	GroupName       string    `json:"groupName"`
	Notes           string    `json:"notes"`
	CreatedAt       time.Time `json:"createdAt"`
	UpdatedAt       time.Time `json:"updatedAt"`
}

type Holding struct {
	ID            string    `json:"id"`
	WorkspaceID   string    `json:"workspaceId"`
	StakeholderID string    `json:"stakeholderId"`
	ShareClassID  string    `json:"shareClassId"`
	RoundID       *string   `json:"roundId"`
	Shares        int64     `json:"shares"`
	PricePaid     *float64  `json:"pricePaid"`
	GrantDate     *string   `json:"grantDate"`
	VestingMonths *int      `json:"vestingMonths"`
	CliffMonths   *int      `json:"cliffMonths"`
	Notes         string    `json:"notes"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`
}

type MeResponse struct {
	Email string `json:"email"`
	Name  string `json:"name"`
}

// ── Auth ──────────────────────────────────────────────────────────────────────

type ctxKey string

const ctxEmail ctxKey = "email"

type jwtClaims struct {
	Email string `json:"email"`
	Name  string `json:"name"`
	Exp   int64  `json:"exp"`
}

func requireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if os.Getenv("DISABLE_AUTH") == "1" {
			ctx := context.WithValue(r.Context(), ctxEmail, "dev@example.com")
			next.ServeHTTP(w, r.WithContext(ctx))
			return
		}

		var token string
		if c, err := r.Cookie("session"); err == nil {
			token = c.Value
		} else {
			auth := r.Header.Get("Authorization")
			if strings.HasPrefix(auth, "Bearer ") {
				token = strings.TrimPrefix(auth, "Bearer ")
			}
		}

		if token == "" {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}

		parts := strings.Split(token, ".")
		if len(parts) < 2 {
			http.Error(w, "invalid token", http.StatusUnauthorized)
			return
		}

		payload, err := base64.RawURLEncoding.DecodeString(parts[1])
		if err != nil {
			http.Error(w, "invalid token", http.StatusUnauthorized)
			return
		}

		var claims jwtClaims
		if err := json.Unmarshal(payload, &claims); err != nil {
			http.Error(w, "invalid token", http.StatusUnauthorized)
			return
		}

		if claims.Exp > 0 && time.Now().Unix() > claims.Exp {
			http.Error(w, "token expired", http.StatusUnauthorized)
			return
		}

		if claims.Email == "" {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}

		ctx := context.WithValue(r.Context(), ctxEmail, claims.Email)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func emailFromCtx(r *http.Request) string {
	v, _ := r.Context().Value(ctxEmail).(string)
	return v
}

// ── Helpers ───────────────────────────────────────────────────────────────────

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func readJSON(r *http.Request, v any) error {
	return json.NewDecoder(r.Body).Decode(v)
}

func nullableDate(s *string) any {
	if s == nil || *s == "" {
		return nil
	}
	return *s
}

// ── Handlers: /api/me ─────────────────────────────────────────────────────────

func getMe(w http.ResponseWriter, r *http.Request) {
	email := emailFromCtx(r)
	writeJSON(w, http.StatusOK, MeResponse{Email: email, Name: email})
}

// ── Handlers: workspaces ──────────────────────────────────────────────────────

func listWorkspaces(w http.ResponseWriter, r *http.Request) {
	rows, err := pool.Query(r.Context(), `
		SELECT id, name, paperos_workspace_id, total_authorized, notes, created_at, updated_at
		FROM workspaces ORDER BY created_at`)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var result []Workspace
	for rows.Next() {
		var ws Workspace
		if err := rows.Scan(&ws.ID, &ws.Name, &ws.PaperosWorkspaceID, &ws.TotalAuthorized,
			&ws.Notes, &ws.CreatedAt, &ws.UpdatedAt); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		result = append(result, ws)
	}
	if result == nil {
		result = []Workspace{}
	}
	writeJSON(w, http.StatusOK, result)
}

func createWorkspace(w http.ResponseWriter, r *http.Request) {
	var b Workspace
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if b.TotalAuthorized == 0 {
		b.TotalAuthorized = 10000000
	}
	var ws Workspace
	err := pool.QueryRow(r.Context(), `
		INSERT INTO workspaces (id, name, paperos_workspace_id, total_authorized, notes)
		VALUES (@id, @name, @papid, @auth, @notes)
		RETURNING id, name, paperos_workspace_id, total_authorized, notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":    b.ID,
			"name":  b.Name,
			"papid": b.PaperosWorkspaceID,
			"auth":  b.TotalAuthorized,
			"notes": b.Notes,
		}).Scan(&ws.ID, &ws.Name, &ws.PaperosWorkspaceID, &ws.TotalAuthorized,
		&ws.Notes, &ws.CreatedAt, &ws.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusCreated, ws)
}

func updateWorkspace(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "workspaceId")
	var b Workspace
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var ws Workspace
	err := pool.QueryRow(r.Context(), `
		UPDATE workspaces SET name=@name, paperos_workspace_id=@papid,
		  total_authorized=@auth, notes=@notes, updated_at=NOW()
		WHERE id=@id
		RETURNING id, name, paperos_workspace_id, total_authorized, notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":    id,
			"name":  b.Name,
			"papid": b.PaperosWorkspaceID,
			"auth":  b.TotalAuthorized,
			"notes": b.Notes,
		}).Scan(&ws.ID, &ws.Name, &ws.PaperosWorkspaceID, &ws.TotalAuthorized,
		&ws.Notes, &ws.CreatedAt, &ws.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, ws)
}

func deleteWorkspace(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "workspaceId")
	_, err := pool.Exec(r.Context(), `DELETE FROM workspaces WHERE id=$1`, id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ── Handlers: share_classes ───────────────────────────────────────────────────

func listShareClasses(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "workspaceId")
	rows, err := pool.Query(r.Context(), `
		SELECT id, workspace_id, name, class_type, authorized, liquidation_pref, seniority, notes, created_at, updated_at
		FROM share_classes WHERE workspace_id=$1 ORDER BY seniority DESC, created_at`, wsID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var result []ShareClass
	for rows.Next() {
		var c ShareClass
		if err := rows.Scan(&c.ID, &c.WorkspaceID, &c.Name, &c.ClassType, &c.Authorized,
			&c.LiquidationPref, &c.Seniority, &c.Notes, &c.CreatedAt, &c.UpdatedAt); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		result = append(result, c)
	}
	if result == nil {
		result = []ShareClass{}
	}
	writeJSON(w, http.StatusOK, result)
}

func createShareClass(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "workspaceId")
	var b ShareClass
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var c ShareClass
	err := pool.QueryRow(r.Context(), `
		INSERT INTO share_classes (id, workspace_id, name, class_type, authorized, liquidation_pref, seniority, notes)
		VALUES (@id, @wsid, @name, @ct, @auth, @lp, @sen, @notes)
		RETURNING id, workspace_id, name, class_type, authorized, liquidation_pref, seniority, notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":    b.ID,
			"wsid":  wsID,
			"name":  b.Name,
			"ct":    b.ClassType,
			"auth":  b.Authorized,
			"lp":    b.LiquidationPref,
			"sen":   b.Seniority,
			"notes": b.Notes,
		}).Scan(&c.ID, &c.WorkspaceID, &c.Name, &c.ClassType, &c.Authorized,
		&c.LiquidationPref, &c.Seniority, &c.Notes, &c.CreatedAt, &c.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusCreated, c)
}

func updateShareClass(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "classId")
	var b ShareClass
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var c ShareClass
	err := pool.QueryRow(r.Context(), `
		UPDATE share_classes SET name=@name, class_type=@ct, authorized=@auth,
		  liquidation_pref=@lp, seniority=@sen, notes=@notes, updated_at=NOW()
		WHERE id=@id
		RETURNING id, workspace_id, name, class_type, authorized, liquidation_pref, seniority, notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":    id,
			"name":  b.Name,
			"ct":    b.ClassType,
			"auth":  b.Authorized,
			"lp":    b.LiquidationPref,
			"sen":   b.Seniority,
			"notes": b.Notes,
		}).Scan(&c.ID, &c.WorkspaceID, &c.Name, &c.ClassType, &c.Authorized,
		&c.LiquidationPref, &c.Seniority, &c.Notes, &c.CreatedAt, &c.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, c)
}

func deleteShareClass(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "classId")
	_, err := pool.Exec(r.Context(), `DELETE FROM share_classes WHERE id=$1`, id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ── Handlers: rounds ──────────────────────────────────────────────────────────

func listRounds(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "workspaceId")
	rows, err := pool.Query(r.Context(), `
		SELECT id, workspace_id, name, round_type,
		  to_char(close_date, 'YYYY-MM-DD'), pre_money_val, post_money_val, price_per_share,
		  notes, created_at, updated_at
		FROM rounds WHERE workspace_id=$1 ORDER BY close_date NULLS LAST, created_at`, wsID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var result []Round
	for rows.Next() {
		var ro Round
		if err := rows.Scan(&ro.ID, &ro.WorkspaceID, &ro.Name, &ro.RoundType,
			&ro.CloseDate, &ro.PreMoney, &ro.PostMoney, &ro.PricePerShare,
			&ro.Notes, &ro.CreatedAt, &ro.UpdatedAt); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		result = append(result, ro)
	}
	if result == nil {
		result = []Round{}
	}
	writeJSON(w, http.StatusOK, result)
}

func createRound(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "workspaceId")
	var b Round
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var ro Round
	err := pool.QueryRow(r.Context(), `
		INSERT INTO rounds (id, workspace_id, name, round_type,
		  close_date, pre_money_val, post_money_val, price_per_share, notes)
		VALUES (@id, @wsid, @name, @rt,
		  CASE WHEN @cd::text='' THEN NULL ELSE @cd::date END,
		  @pre, @post, @pps, @notes)
		RETURNING id, workspace_id, name, round_type,
		  to_char(close_date,'YYYY-MM-DD'), pre_money_val, post_money_val, price_per_share,
		  notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":    b.ID,
			"wsid":  wsID,
			"name":  b.Name,
			"rt":    b.RoundType,
			"cd":    nullableDate(b.CloseDate),
			"pre":   b.PreMoney,
			"post":  b.PostMoney,
			"pps":   b.PricePerShare,
			"notes": b.Notes,
		}).Scan(&ro.ID, &ro.WorkspaceID, &ro.Name, &ro.RoundType,
		&ro.CloseDate, &ro.PreMoney, &ro.PostMoney, &ro.PricePerShare,
		&ro.Notes, &ro.CreatedAt, &ro.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusCreated, ro)
}

func updateRound(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "roundId")
	var b Round
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var ro Round
	err := pool.QueryRow(r.Context(), `
		UPDATE rounds SET name=@name, round_type=@rt,
		  close_date=CASE WHEN @cd::text='' THEN NULL ELSE @cd::date END,
		  pre_money_val=@pre, post_money_val=@post, price_per_share=@pps,
		  notes=@notes, updated_at=NOW()
		WHERE id=@id
		RETURNING id, workspace_id, name, round_type,
		  to_char(close_date,'YYYY-MM-DD'), pre_money_val, post_money_val, price_per_share,
		  notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":    id,
			"name":  b.Name,
			"rt":    b.RoundType,
			"cd":    nullableDate(b.CloseDate),
			"pre":   b.PreMoney,
			"post":  b.PostMoney,
			"pps":   b.PricePerShare,
			"notes": b.Notes,
		}).Scan(&ro.ID, &ro.WorkspaceID, &ro.Name, &ro.RoundType,
		&ro.CloseDate, &ro.PreMoney, &ro.PostMoney, &ro.PricePerShare,
		&ro.Notes, &ro.CreatedAt, &ro.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, ro)
}

func deleteRound(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "roundId")
	_, err := pool.Exec(r.Context(), `DELETE FROM rounds WHERE id=$1`, id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ── Handlers: stakeholders ────────────────────────────────────────────────────

func listStakeholders(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "workspaceId")
	rows, err := pool.Query(r.Context(), `
		SELECT id, workspace_id, name, email, stakeholder_type, group_name, notes, created_at, updated_at
		FROM stakeholders WHERE workspace_id=$1 ORDER BY stakeholder_type, name`, wsID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var result []Stakeholder
	for rows.Next() {
		var s Stakeholder
		if err := rows.Scan(&s.ID, &s.WorkspaceID, &s.Name, &s.Email,
			&s.StakeholderType, &s.GroupName, &s.Notes, &s.CreatedAt, &s.UpdatedAt); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		result = append(result, s)
	}
	if result == nil {
		result = []Stakeholder{}
	}
	writeJSON(w, http.StatusOK, result)
}

func createStakeholder(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "workspaceId")
	var b Stakeholder
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var s Stakeholder
	err := pool.QueryRow(r.Context(), `
		INSERT INTO stakeholders (id, workspace_id, name, email, stakeholder_type, group_name, notes)
		VALUES (@id, @wsid, @name, @email, @st, @gn, @notes)
		RETURNING id, workspace_id, name, email, stakeholder_type, group_name, notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":    b.ID,
			"wsid":  wsID,
			"name":  b.Name,
			"email": b.Email,
			"st":    b.StakeholderType,
			"gn":    b.GroupName,
			"notes": b.Notes,
		}).Scan(&s.ID, &s.WorkspaceID, &s.Name, &s.Email,
		&s.StakeholderType, &s.GroupName, &s.Notes, &s.CreatedAt, &s.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusCreated, s)
}

func updateStakeholder(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "stakeholderId")
	var b Stakeholder
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var s Stakeholder
	err := pool.QueryRow(r.Context(), `
		UPDATE stakeholders SET name=@name, email=@email, stakeholder_type=@st,
		  group_name=@gn, notes=@notes, updated_at=NOW()
		WHERE id=@id
		RETURNING id, workspace_id, name, email, stakeholder_type, group_name, notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":    id,
			"name":  b.Name,
			"email": b.Email,
			"st":    b.StakeholderType,
			"gn":    b.GroupName,
			"notes": b.Notes,
		}).Scan(&s.ID, &s.WorkspaceID, &s.Name, &s.Email,
		&s.StakeholderType, &s.GroupName, &s.Notes, &s.CreatedAt, &s.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, s)
}

func deleteStakeholder(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "stakeholderId")
	_, err := pool.Exec(r.Context(), `DELETE FROM stakeholders WHERE id=$1`, id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ── Handlers: holdings ────────────────────────────────────────────────────────

func listHoldings(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "workspaceId")
	rows, err := pool.Query(r.Context(), `
		SELECT id, workspace_id, stakeholder_id, share_class_id, round_id,
		  shares, price_paid, to_char(grant_date,'YYYY-MM-DD'),
		  vesting_months, cliff_months, notes, created_at, updated_at
		FROM holdings WHERE workspace_id=$1 ORDER BY created_at`, wsID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var result []Holding
	for rows.Next() {
		var h Holding
		if err := rows.Scan(&h.ID, &h.WorkspaceID, &h.StakeholderID, &h.ShareClassID, &h.RoundID,
			&h.Shares, &h.PricePaid, &h.GrantDate,
			&h.VestingMonths, &h.CliffMonths, &h.Notes, &h.CreatedAt, &h.UpdatedAt); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		result = append(result, h)
	}
	if result == nil {
		result = []Holding{}
	}
	writeJSON(w, http.StatusOK, result)
}

func createHolding(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "workspaceId")
	var b Holding
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var h Holding
	err := pool.QueryRow(r.Context(), `
		INSERT INTO holdings (id, workspace_id, stakeholder_id, share_class_id, round_id,
		  shares, price_paid, grant_date, vesting_months, cliff_months, notes)
		VALUES (@id, @wsid, @shid, @scid, NULLIF(@rid,''),
		  @shares, @price,
		  CASE WHEN @gd::text='' THEN NULL ELSE @gd::date END,
		  @vm, @cm, @notes)
		RETURNING id, workspace_id, stakeholder_id, share_class_id, round_id,
		  shares, price_paid, to_char(grant_date,'YYYY-MM-DD'),
		  vesting_months, cliff_months, notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":     b.ID,
			"wsid":   wsID,
			"shid":   b.StakeholderID,
			"scid":   b.ShareClassID,
			"rid":    nilToEmpty(b.RoundID),
			"shares": b.Shares,
			"price":  b.PricePaid,
			"gd":     nullableDate(b.GrantDate),
			"vm":     b.VestingMonths,
			"cm":     b.CliffMonths,
			"notes":  b.Notes,
		}).Scan(&h.ID, &h.WorkspaceID, &h.StakeholderID, &h.ShareClassID, &h.RoundID,
		&h.Shares, &h.PricePaid, &h.GrantDate,
		&h.VestingMonths, &h.CliffMonths, &h.Notes, &h.CreatedAt, &h.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusCreated, h)
}

func updateHolding(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "holdingId")
	var b Holding
	if err := readJSON(r, &b); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	var h Holding
	err := pool.QueryRow(r.Context(), `
		UPDATE holdings SET stakeholder_id=@shid, share_class_id=@scid,
		  round_id=NULLIF(@rid,''), shares=@shares, price_paid=@price,
		  grant_date=CASE WHEN @gd::text='' THEN NULL ELSE @gd::date END,
		  vesting_months=@vm, cliff_months=@cm, notes=@notes, updated_at=NOW()
		WHERE id=@id
		RETURNING id, workspace_id, stakeholder_id, share_class_id, round_id,
		  shares, price_paid, to_char(grant_date,'YYYY-MM-DD'),
		  vesting_months, cliff_months, notes, created_at, updated_at`,
		pgx.NamedArgs{
			"id":     id,
			"shid":   b.StakeholderID,
			"scid":   b.ShareClassID,
			"rid":    nilToEmpty(b.RoundID),
			"shares": b.Shares,
			"price":  b.PricePaid,
			"gd":     nullableDate(b.GrantDate),
			"vm":     b.VestingMonths,
			"cm":     b.CliffMonths,
			"notes":  b.Notes,
		}).Scan(&h.ID, &h.WorkspaceID, &h.StakeholderID, &h.ShareClassID, &h.RoundID,
		&h.Shares, &h.PricePaid, &h.GrantDate,
		&h.VestingMonths, &h.CliffMonths, &h.Notes, &h.CreatedAt, &h.UpdatedAt)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, h)
}

func deleteHolding(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "holdingId")
	_, err := pool.Exec(r.Context(), `DELETE FROM holdings WHERE id=$1`, id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func nilToEmpty(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// ── Static file serving ───────────────────────────────────────────────────────

type spaHandler struct {
	root http.FileSystem
}

func (h spaHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	f, err := h.root.Open(r.URL.Path)
	if err != nil {
		// Fall back to index.html for SPA routing
		r2 := *r
		r2.URL.Path = "/"
		http.FileServer(h.root).ServeHTTP(w, &r2)
		return
	}
	f.Close()
	http.FileServer(h.root).ServeHTTP(w, r)
}

// ── Main ──────────────────────────────────────────────────────────────────────

func main() {
	_ = godotenv.Load()

	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL is required")
	}

	var err error
	pool, err = pgxpool.New(context.Background(), dbURL)
	if err != nil {
		log.Fatalf("connect db: %v", err)
	}
	defer pool.Close()

	if _, err := pool.Exec(context.Background(), schemaSQL); err != nil {
		log.Fatalf("run schema: %v", err)
	}
	log.Println("schema applied")

	r := chi.NewRouter()
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Access-Control-Allow-Origin", r.Header.Get("Origin"))
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type,Authorization")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	})

	r.Route("/api", func(r chi.Router) {
		r.Use(requireAuth)

		r.Get("/me", getMe)

		r.Get("/workspaces", listWorkspaces)
		r.Post("/workspaces", createWorkspace)
		r.Put("/workspaces/{workspaceId}", updateWorkspace)
		r.Delete("/workspaces/{workspaceId}", deleteWorkspace)

		r.Get("/workspaces/{workspaceId}/share-classes", listShareClasses)
		r.Post("/workspaces/{workspaceId}/share-classes", createShareClass)
		r.Put("/workspaces/{workspaceId}/share-classes/{classId}", updateShareClass)
		r.Delete("/workspaces/{workspaceId}/share-classes/{classId}", deleteShareClass)

		r.Get("/workspaces/{workspaceId}/rounds", listRounds)
		r.Post("/workspaces/{workspaceId}/rounds", createRound)
		r.Put("/workspaces/{workspaceId}/rounds/{roundId}", updateRound)
		r.Delete("/workspaces/{workspaceId}/rounds/{roundId}", deleteRound)

		r.Get("/workspaces/{workspaceId}/stakeholders", listStakeholders)
		r.Post("/workspaces/{workspaceId}/stakeholders", createStakeholder)
		r.Put("/workspaces/{workspaceId}/stakeholders/{stakeholderId}", updateStakeholder)
		r.Delete("/workspaces/{workspaceId}/stakeholders/{stakeholderId}", deleteStakeholder)

		r.Get("/workspaces/{workspaceId}/holdings", listHoldings)
		r.Post("/workspaces/{workspaceId}/holdings", createHolding)
		r.Put("/workspaces/{workspaceId}/holdings/{holdingId}", updateHolding)
		r.Delete("/workspaces/{workspaceId}/holdings/{holdingId}", deleteHolding)
	})

	// Static files
	r.Handle("/*", spaHandler{root: http.Dir("../../dist")})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8083"
	}
	fmt.Printf("captable-api listening on :%s\n", port)
	log.Fatal(http.ListenAndServe(":"+port, r))
}
