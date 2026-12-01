-- P256 reversao (PEN-50) - devolve ao anon exactamente as palavras de grau que a candidata revogou, mesa por mesa.
-- GERADA por scripts/p256-graus-de-anon-nas-seis.mjs a partir do catalogo vivo (2026-12-01T07:09:15.857Z); NAO EDITAR A MAO.
-- Premissa medida: evidence/p254-exposicao-anonima-das-doze-01-12-sm117g.json (2026-12-01T06:36:45.331Z), instrumento scripts/p254-exposicao-anonima-das-doze-01-12.mjs, emissor 25388 B / md5 1db19fa6b5a2.
-- NAO APLICAR SEM FRASE LITERAL DO UTILIZADOR. O que esta medido: as palavras vem de aclexplode, nao da memoria: attendance={DELETE INSERT MAINTAIN REFERENCES SELECT TRIGGER TRUNCATE UPDATE}; gate_checkins={MAINTAIN SELECT}; grades={DELETE INSERT MAINTAIN REFERENCES SELECT TRIGGER TRUNCATE UPDATE}; guardian_students={MAINTAIN SELECT}; route_incidents={MAINTAIN SELECT}; student_messages={MAINTAIN SELECT}.
-- O que nao toca: authenticated, service_role, postgres, policies (essa e a peca p255 da PEN-47, linha e OK proprios),
--   grants de funcoes (p143, ja aplicada), vistas, dados, e o mecanismo pg_default_acl, que continua a dar grau do
--   anon a mesas novas - essa e outra decisao, fora desta peca.
-- Alcance com conta lida nesta corrida, nao estimativa: o censo do publico da 163 mesas com grau nominal do anon, num total de 183 mesas e 500 graus. Esta peca trata as 6 do censo das doze; as outras 157 ficam por tratar e pedem linha propria.
-- Forma de execucao: uma so transaccao, com as duas marcas nos bytes crus (/^BEGIN;/m e /^COMMIT;/m), que e a regua do
--   aplicador. a reversao devolve a lista medida do catalogo e nao uma reconstrucao lembrada, e por isso o vocabulario e a ordem do servidor.

BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.attendance TO anon;
GRANT MAINTAIN, SELECT ON TABLE public.gate_checkins TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.grades TO anon;
GRANT MAINTAIN, SELECT ON TABLE public.guardian_students TO anon;
GRANT MAINTAIN, SELECT ON TABLE public.route_incidents TO anon;
GRANT MAINTAIN, SELECT ON TABLE public.student_messages TO anon;
COMMIT;
