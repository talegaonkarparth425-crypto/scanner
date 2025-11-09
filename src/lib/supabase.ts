import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Profile {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Subscription {
  id: string;
  user_id: string;
  tier: 'free' | 'basic' | 'pro' | 'enterprise';
  scans_used: number;
  scans_limit: number;
  reset_date: string;
  started_at: string;
  expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Scan {
  id: string;
  user_id: string;
  target_url: string;
  scan_type: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'stopped';
  results: Record<string, any>;
  vulnerability_count: number;
  started_at?: string;
  completed_at?: string;
  created_at: string;
}

export interface Bug {
  id: string;
  user_id: string;
  scan_id?: string;
  title: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  cve_id?: string;
  cvss_score?: number;
  affected_url: string;
  vulnerability_type: string;
  remediation?: string;
  created_at: string;
  updated_at: string;
}
