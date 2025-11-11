/*
  # Create profiles table
  
  1. New Tables
    - `profiles`
      - `id` (uuid, primary key) - User ID from auth.users
      - `email` (text, unique) - User email
      - `full_name` (text) - User's full name
      - `avatar_url` (text) - Profile picture URL
      - `created_at` (timestamp) - Account creation time
      - `updated_at` (timestamp) - Last update time
  
  2. Security
    - Enable RLS on `profiles` table
    - Users can only read/update their own profile
    - Service role can manage all profiles
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text,
  avatar_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Service role can manage all profiles"
  ON profiles FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
