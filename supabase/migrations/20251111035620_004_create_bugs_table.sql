/*
  # Create bugs table
  
  1. New Tables
    - `bugs`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key) - Links to profiles
      - `scan_id` (uuid, foreign key) - Links to parent scan (optional)
      - `title` (text) - Bug/vulnerability title
      - `description` (text) - Detailed description
      - `severity` (text) - Severity level: critical, high, medium, low, info
      - `status` (text) - Bug status: open, in_progress, resolved, closed
      - `cve_id` (text) - CVE identifier if applicable
      - `cvss_score` (numeric) - CVSS score if available
      - `affected_url` (text) - URL where vulnerability exists
      - `vulnerability_type` (text) - Type of vulnerability
      - `remediation` (text) - How to fix the issue
      - `created_at` (timestamp) - Record creation time
      - `updated_at` (timestamp) - Last update time
  
  2. Security
    - Enable RLS on `bugs` table
    - Users can only view/manage bugs they created
    - Service role can manage all bugs
*/

CREATE TABLE IF NOT EXISTS bugs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  scan_id uuid REFERENCES scans(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  cve_id text,
  cvss_score numeric(3,1),
  affected_url text NOT NULL,
  vulnerability_type text NOT NULL,
  remediation text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_bugs_user_id ON bugs(user_id);
CREATE INDEX idx_bugs_scan_id ON bugs(scan_id);
CREATE INDEX idx_bugs_severity ON bugs(severity);
CREATE INDEX idx_bugs_status ON bugs(status);
CREATE INDEX idx_bugs_created_at ON bugs(created_at DESC);

ALTER TABLE bugs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own bugs"
  ON bugs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create bugs"
  ON bugs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own bugs"
  ON bugs FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own bugs"
  ON bugs FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all bugs"
  ON bugs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
