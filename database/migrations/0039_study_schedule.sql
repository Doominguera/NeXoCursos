-- Plano de estudos inteligente (prioridade 15). O aluno escolhe cursos, dias da semana, minutos por dia e horário;
-- o servidor monta as sessões na agenda existente (study_plans), marcadas com o plano de origem e a chave do item
-- (aula, atividade, exercícios ou revisão, com a parte). Sessões feitas ou editadas à mão nunca são refeitas: a
-- edição manual tira a marca do plano. Atrasos e mudanças de disponibilidade geram uma nova previsão que o aluno
-- aprova antes de a agenda mudar.
CREATE TABLE study_schedules (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) = 36),
  user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK(status IN ('ativo', 'encerrado')),
  courses_json TEXT NOT NULL CHECK(json_valid(courses_json) AND json_array_length(courses_json) BETWEEN 1 AND 10),
  weekdays_json TEXT NOT NULL CHECK(json_valid(weekdays_json) AND json_array_length(weekdays_json) BETWEEN 1 AND 7),
  minutes_per_day INTEGER NOT NULL CHECK(minutes_per_day BETWEEN 15 AND 480),
  start_minute INTEGER NOT NULL CHECK(start_minute BETWEEN 0 AND 1439),
  starts_on TEXT NOT NULL CHECK(length(starts_on) = 10),
  forecast_on TEXT CHECK(forecast_on IS NULL OR length(forecast_on) = 10),
  total_minutes INTEGER NOT NULL DEFAULT 0 CHECK(total_minutes >= 0),
  estimated INTEGER NOT NULL DEFAULT 1 CHECK(estimated IN (0, 1)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  closed_at INTEGER
) STRICT;
CREATE UNIQUE INDEX study_schedules_active ON study_schedules(user_id) WHERE status = 'ativo';

-- Histórico do plano: criação, ajuste aprovado, troca de disponibilidade e encerramento, com a previsão antes e depois.
CREATE TABLE study_schedule_events (
  id TEXT PRIMARY KEY NOT NULL CHECK(length(id) = 36),
  schedule_id TEXT NOT NULL REFERENCES study_schedules(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  event TEXT NOT NULL CHECK(event IN ('criado', 'ajustado', 'substituido', 'encerrado')),
  forecast_before TEXT,
  forecast_after TEXT,
  sessions INTEGER CHECK(sessions IS NULL OR sessions >= 0),
  at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
CREATE INDEX study_schedule_events_user ON study_schedule_events(user_id, at);

ALTER TABLE study_plans ADD COLUMN schedule_id TEXT;
ALTER TABLE study_plans ADD COLUMN plan_key TEXT CHECK(plan_key IS NULL OR length(plan_key) BETWEEN 3 AND 160);
CREATE INDEX study_plans_schedule ON study_plans(schedule_id, done_at);
