/*
  # Create subscriptions table
  
  1. New Tables
    - `subscriptions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key) - Links to profiles
      - `tier` (text) - Subscription tier: free, basic, pro, enterprise
      - `scans_used` (integer) - Number of scans used in current period
      - `scans_limit` (integer) - Max scans allowed for tier
      - `reset_date` (timestamp) - When scan count resets
      - `started_at` (timestamp) - Subscription start time
      - `expires_at` (timestamp) - Subscription expiration (optional)
      - `created_at` (timestamp) - Record creation time
      - `updated_at` (timestamp) - Last update time
  
  2. Security
    - Enable RLS on `subscriptions` table
    - Users can only view/update their own subscription
    - Service role can manage all subscriptions
*/

CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tier text NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'basic', 'pro', 'enterprise')),
  scans_used integer NOT NULL DEFAULT 0,
  scans_limit integer NOT NULL DEFAULT 10,
  reset_date timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own subscription"
  ON subscriptions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own subscription"
  ON subscriptions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Service role can manage all subscriptions"
  ON subscriptions FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
