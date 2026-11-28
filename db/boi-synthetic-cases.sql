-- Isolated synthetic evaluator data. No change to authentication or expenditure tables.
CREATE TABLE IF NOT EXISTS boi_demo_assignments_v1 (
 institution text NOT NULL, case_id text NOT NULL, preparer text NOT NULL, reviewer text NOT NULL, approver text NOT NULL,
 title text NOT NULL, facts jsonb NOT NULL, missing_evidence text[] NOT NULL, PRIMARY KEY(institution,case_id),
 CHECK(preparer<>reviewer AND preparer<>approver AND reviewer<>approver)
);
CREATE TABLE IF NOT EXISTS boi_demo_actions_v1 (
 institution text NOT NULL, case_id text NOT NULL, action text NOT NULL CHECK(action IN ('prepare','review','accept')),
 actor text NOT NULL, artifact jsonb NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(institution,case_id,action), FOREIGN KEY(institution,case_id) REFERENCES boi_demo_assignments_v1
);
INSERT INTO boi_demo_assignments_v1 VALUES
 ('BOI','SYN-201','boi-reviewer','administrator','boi-evidence-signoff','Ceramic kiln workshop','{"equipment":7500000,"contribution":2000000,"request":6000000}',ARRAY['Signed supplier quotation','Contribution evidence']),
 ('BOI','SYN-202','boi-reviewer','administrator','boi-evidence-signoff','Packaging line','{"equipment":4800000,"contribution":1200000,"request":3600000}',ARRAY['Cash-flow assumptions']),
 ('BOI','SYN-203','boi-control-preparer','administrator','boi-evidence-signoff','Unassigned synthetic control','{}',ARRAY['Cost breakdown']),
 ('CONTROL','SYN-204','boi-reviewer','administrator','boi-evidence-signoff','Separate synthetic institution','{}',ARRAY['Cost breakdown'])
 ON CONFLICT DO NOTHING;
