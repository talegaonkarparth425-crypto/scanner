/*
  # Create reports table
  
  1. New Tables
    - `reports`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key) - Links to profiles
      - `scan_id` (uuid, foreign key) - Links to parent scan
      - `report_type` (text) - Type of report: pdf, json, csv
      - `file_path` (text) - Path to saved report file
      - `title` (text) - Report title
      - `generated_at` (timestamp) - When report was generated
      - `created_at` (timestamp) - Record creation time
  
  2. Security
    - Enable RLS on `reports` table
    - Users can only view/manage reports they created
    - Service role can manage all reports
*/

CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  report_type text NOT NULL CHECK (report_type IN ('pdf', 'json', 'csv')),
  file_path text,
  title text NOT NULL,
  generated_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_reports_user_id ON reports(user_id);
CREATE INDEX idx_reports_scan_id ON reports(scan_id);
CREATE INDEX idx_reports_created_at ON reports(created_at DESC);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own reports"
  ON reports FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create reports"
  ON reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own reports"
  ON reports FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all reports"
  ON reports FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
