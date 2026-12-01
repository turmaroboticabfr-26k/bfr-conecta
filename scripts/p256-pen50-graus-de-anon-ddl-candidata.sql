-- P256 candidata (PEN-50) - revoga todos os graus de mesa do papel anon nas seis mesas onde o anon tem entrada nominal no ACL.
-- GERADA por scripts/p256-graus-de-anon-nas-seis.mjs a partir do catalogo vivo (2026-12-01T07:09:15.857Z); NAO EDITAR A MAO.
-- Premissa medida: evidence/p254-exposicao-anonima-das-doze-01-12-sm117g.json (2026-12-01T06:36:45.331Z), instrumento scripts/p254-exposicao-anonima-das-doze-01-12.mjs, emissor 25388 B / md5 1db19fa6b5a2.
-- NAO APLICAR SEM FRASE LITERAL DO UTILIZADOR. O que esta medido: seis mesas com entrada nominal de anon: attendance (arwdDxtm), gate_checkins (rm), grades (arwdDxtm), guardian_students (rm), route_incidents (rm), student_messages (rm). Nenhuma das seis da ao anon o grau de escrita a (INSERT),
-- O que nao toca: authenticated, service_role, postgres, policies (essa e a peca p255 da PEN-47, linha e OK proprios),
--   grants de funcoes (p143, ja aplicada), vistas, dados, e o mecanismo pg_default_acl, que continua a dar grau do
--   anon a mesas novas - essa e outra decisao, fora desta peca.
-- Alcance com conta lida nesta corrida, nao estimativa: o censo do publico da 163 mesas com grau nominal do anon, num total de 183 mesas e 500 graus. Esta peca trata as 6 do censo das doze; as outras 157 ficam por tratar e pedem linha propria.
-- Forma de execucao: uma so transaccao, com as duas marcas nos bytes crus (/^BEGIN;/m e /^COMMIT;/m), que e a regua do
--   aplicador. meia peca aplicada deixaria o anon com graus a meio e sem caminho de volta simetrico, e e isso que a transaccao impede.

BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';
REVOKE ALL ON TABLE public.attendance FROM anon;
REVOKE ALL ON TABLE public.gate_checkins FROM anon;
REVOKE ALL ON TABLE public.grades FROM anon;
REVOKE ALL ON TABLE public.guardian_students FROM anon;
REVOKE ALL ON TABLE public.route_incidents FROM anon;
REVOKE ALL ON TABLE public.student_messages FROM anon;
COMMIT;
