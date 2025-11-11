/*
  # Create CVE search history table
  
  1. New Tables
    - `cve_searches`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key) - Links to profiles
      - `cve_id` (text) - CVE identifier searched
      - `results` (jsonb) - Search results data
      - `created_at` (timestamp) - When search was performed
  
  2. Security
    - Enable RLS on `cve_searches` table
    - Users can only view their own search history
    - Service role can manage all searches
*/

CREATE TABLE IF NOT EXISTS cve_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  cve_id text NOT NULL,
  results jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_cve_searches_user_id ON cve_searches(user_id);
CREATE INDEX idx_cve_searches_cve_id ON cve_searches(cve_id);
CREATE INDEX idx_cve_searches_created_at ON cve_searches(created_at DESC);

ALTER TABLE cve_searches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own cve searches"
  ON cve_searches FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create cve searches"
  ON cve_searches FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role can manage all cve searches"
  ON cve_searches FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
