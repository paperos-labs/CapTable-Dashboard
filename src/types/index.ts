export interface MeResponse {
  email: string;
  name: string;
}

export interface Workspace {
  id: string;
  name: string;
  paperosWorkspaceId: string;
  totalAuthorized: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShareClass {
  id: string;
  workspaceId: string;
  name: string;
  classType: string;       // common, preferred, option, warrant, safe, note
  authorized: number;
  liquidationPref: number;
  seniority: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Round {
  id: string;
  workspaceId: string;
  name: string;
  roundType: string;       // priced, safe, note, option_grant
  closeDate: string | null;
  preMoney: number | null;
  postMoney: number | null;
  pricePerShare: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Stakeholder {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  stakeholderType: string; // founder, investor, employee, advisor, option_pool, other
  groupName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Holding {
  id: string;
  workspaceId: string;
  stakeholderId: string;
  shareClassId: string;
  roundId: string | null;
  shares: number;
  pricePaid: number | null;
  grantDate: string | null;
  vestingMonths: number | null;
  cliffMonths: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}
