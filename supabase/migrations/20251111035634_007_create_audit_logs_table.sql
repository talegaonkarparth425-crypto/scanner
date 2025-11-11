/*
  # Create audit logs table
  
  1. New Tables
    - `audit_logs`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key) - Links to profiles
      - `action` (text) - Action performed (scan_created, scan_completed, bug_created, etc.)
      - `resource_type` (text) - Type of resource (scan, bug, report, etc.)
      - `resource_id` (uuid) - ID of affected resource
      - `details` (jsonb) - Additional action details
      - `ip_address` (text) - IP address of requester
      - `created_at` (timestamp) - When action occurred
  
  2. Security
    - Enable RLS on `audit_logs` table
    - Users can only view their own audit logs
    - Service role can manage all logs
*/

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action text NOT NULL,
  resource_type text,
  resource_id uuid,
  details jsonb DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own audit logs"
  ON audit_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all audit logs"
  ON audit_logs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
