export type IssueCategory = 'pothole' | 'waterlogging' | 'streetlight' | 'drainage' | 'garbage';

export type IssueStatus = 'reported' | 'verified' | 'dispatched' | 'in_progress' | 'resolved';

export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface GeoBounds {
  north: number;
  east: number;
  south: number;
  west: number;
}

export interface IssueComment {
  id: string;
  author: string;
  text: string;
  timestamp: string;
}

export interface CivicIssue {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  status: IssueStatus;
  ward: string;
  landmark: string;
  lat: number;
  lng: number;
  upvotes: number;
  createdAt: string; // ISO string
  imageUrl?: string;
  reporter: string;
  assignedContributor?: string;
  severity: IssueSeverity;
  comments?: IssueComment[];
}

export type SortOption = 'upvotes' | 'newest' | 'severity';
