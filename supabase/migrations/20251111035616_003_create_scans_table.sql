/*
  # Create scans table
  
  1. New Tables
    - `scans`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key) - Links to profiles
      - `target_url` (text) - URL being scanned
      - `scan_type` (text) - Type of scan performed
      - `status` (text) - Scan status: pending, running, completed, failed, stopped
      - `results` (jsonb) - Complete scan results
      - `vulnerability_count` (integer) - Number of vulnerabilities found
      - `started_at` (timestamp) - When scan started
      - `completed_at` (timestamp) - When scan completed
      - `created_at` (timestamp) - Record creation time
  
  2. Security
    - Enable RLS on `scans` table
    - Users can only view scans they created
    - Users can only insert/update their own scans
    - Service role can manage all scans
*/

CREATE TABLE IF NOT EXISTS scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_url text NOT NULL,
  scan_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'stopped')),
  results jsonb DEFAULT '{}'::jsonb,
  vulnerability_count integer DEFAULT 0,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_scans_user_id ON scans(user_id);
CREATE INDEX idx_scans_status ON scans(status);
CREATE INDEX idx_scans_created_at ON scans(created_at DESC);

ALTER TABLE scans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own scans"
  ON scans FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create scans"
  ON scans FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own scans"
  ON scans FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role can manage all scans"
  ON scans FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
