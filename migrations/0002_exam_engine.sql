-- hamfirst D1 migration 0002 — 考证引擎（R8.1）
-- 真源：PRD moce-prd-ham-v0.4.md §0-2（考试结构）/§0-6（freemium 阶梯）/§2.5（解析配额）/§4.1（users/explanation_usage）

-- 用户（Google OAuth 附属 profile；OAuth 端点本阶段未开，表先建，账号阶段直接用）
CREATE TABLE users (
  id            INTEGER PRIMARY KEY,
  google_sub    TEXT NOT NULL UNIQUE,
  email         TEXT NOT NULL,
  name          TEXT,
  avatar_url    TEXT,
  callsign      TEXT,
  grid          TEXT,
  license_class TEXT CHECK (license_class IN ('technician','general','extra') OR license_class IS NULL),
  plan          TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','basic','pro')),
  sub_status    TEXT NOT NULL DEFAULT 'none' CHECK (sub_status IN ('none','active','canceled','past_due')),
  sub_period_end TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 会话（随机 token 下发，库存 sha256；OAuth 账号阶段复用）
CREATE TABLE sessions (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

-- 未登录设备（10 题体验计数：服务端静默记账，计数永不下发前端——R8.1 任务纪律 #5）
CREATE TABLE anon_devices (
  device_id   TEXT PRIMARY KEY,
  trial_used  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 题池元数据（NCVEC 公有领域；版本/勘误出处见 data/PROVENANCE.md）
CREATE TABLE pools (
  level          TEXT PRIMARY KEY CHECK (level IN ('technician','general','extra')),
  element        INTEGER NOT NULL,
  version        TEXT NOT NULL,
  effective      TEXT NOT NULL,
  errata         TEXT NOT NULL,
  question_count INTEGER NOT NULL,
  exam_questions INTEGER NOT NULL,
  pass_mark      INTEGER NOT NULL,
  source_url     TEXT NOT NULL,
  source_sha256  TEXT NOT NULL,
  seeded_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 题目（一字段一列；深度解析为本站自写内容，本阶段全 NULL=TODO，配额端点先就位）
CREATE TABLE questions (
  id          TEXT PRIMARY KEY,            -- 如 T1A01
  level       TEXT NOT NULL REFERENCES pools(level),
  sub         TEXT NOT NULL,               -- 子元素 T1
  group_id    TEXT NOT NULL,               -- 组 T1A（35/35/50 组各抽 1 题组卷）
  correct     TEXT NOT NULL CHECK (correct IN ('A','B','C','D')),
  ref         TEXT,                        -- FCC 条文引用（97.1 等；答案出处免费层即得）
  question    TEXT NOT NULL,
  opt_a       TEXT NOT NULL,
  opt_b       TEXT NOT NULL,
  opt_c       TEXT NOT NULL,
  opt_d       TEXT NOT NULL,
  explanation TEXT                          -- 深度解析（自写；NULL=未写，不计数不扣配额）
);
CREATE INDEX idx_questions_level_group ON questions(level, group_id);

-- 练习/组卷记录（user NULL + device_id = 未登录体验卷）
CREATE TABLE exams (
  id           TEXT PRIMARY KEY,
  user_id      INTEGER REFERENCES users(id),
  device_id    TEXT REFERENCES anon_devices(device_id),
  level        TEXT NOT NULL REFERENCES pools(level),
  mode         TEXT NOT NULL CHECK (mode IN ('trial','practice','exam')),
  question_ids TEXT NOT NULL,              -- JSON 数组，组卷顺序
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','finished','abandoned')),
  score        INTEGER,
  total        INTEGER NOT NULL,
  started_at   TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at  TEXT
);
CREATE INDEX idx_exams_user ON exams(user_id, started_at DESC);
CREATE INDEX idx_exams_device ON exams(device_id);

-- 逐题作答（client 幂等：同题重答=UPDATE 覆盖）
CREATE TABLE exam_answers (
  exam_id      TEXT NOT NULL REFERENCES exams(id),
  question_id  TEXT NOT NULL REFERENCES questions(id),
  selected     TEXT NOT NULL CHECK (selected IN ('A','B','C','D')),
  is_correct   INTEGER NOT NULL,
  answered_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (exam_id, question_id)
);

-- 深度解析月配额（登录免费 30 条/月，自然月重置；超额=Basic 起；计数永不下发前端）
CREATE TABLE explanation_usage (
  user_id    INTEGER NOT NULL REFERENCES users(id),
  period     TEXT NOT NULL,                -- 'YYYY-MM'
  count_used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, period)
);
