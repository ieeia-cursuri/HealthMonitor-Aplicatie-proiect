-- =====================================================================
-- HealthMonitor DB - utilizatori si drepturi
-- Anexa A a indrumarului "Aplicatia web HealthMonitor": scriptul provine din
-- proiectul HealthMonitor DB (github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect).
-- Aplicatia web NU se conecteaza ca "postgres", ci ca un utilizator
-- cu drepturi minime.
-- HealthMonitor DB, lucrarea 13. Script idempotent; se ruleaza dupa 01..05.
-- Parolele de mai jos sunt doar pentru laboratorul local (ca in docker-compose.yml);
-- pe un server real se schimba cu \password hm_app.
-- =====================================================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'hm_app') THEN
        CREATE ROLE hm_app LOGIN PASSWORD 'hm_app_parola';
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'hm_raport') THEN
        CREATE ROLE hm_raport LOGIN PASSWORD 'hm_raport_parola';
    END IF;
END $$;

GRANT CONNECT ON DATABASE healthmonitor TO hm_app, hm_raport;
GRANT USAGE   ON SCHEMA public          TO hm_app, hm_raport;

-- aplicatia: citeste tot, scrie doar unde are nevoie, nu sterge masuratori
GRANT SELECT ON ALL TABLES IN SCHEMA public TO hm_app;
GRANT INSERT, UPDATE ON pacienti, dispozitive, dispozitiv_parametri, consultatii TO hm_app;
GRANT INSERT ON masuratori TO hm_app;
GRANT UPDATE (confirmata_de, confirmata_la) ON alarme TO hm_app;
GRANT EXECUTE ON PROCEDURE sp_inregistreaza_masurare(varchar, varchar, numeric, timestamptz) TO hm_app;

-- raportare: doar citire pe view-uri
GRANT SELECT ON v_ultima_masurare, v_statistici_zilnice, v_alarme_active TO hm_raport;

-- completari (lucrarea 13) -------------------------------------------
-- triggerele ruleaza cu drepturile utilizatorului care a declansat comanda:
-- o valoare anormala inserata de aplicatie creeaza o alarma, iar o modificare
-- a unui pacient scrie in audit. Fara UPDATE / DELETE, aplicatia nu poate
-- modifica sau sterge alarmele si auditul.
GRANT INSERT ON alarme, audit_pacienti TO hm_app;
GRANT EXECUTE ON PROCEDURE sp_confirma_alarma(bigint, integer) TO hm_app;

-- raportarea vede si fisa pacientului si statisticile precalculate
GRANT SELECT ON v_fisa_pacient, mv_statistici_zilnice TO hm_raport;
