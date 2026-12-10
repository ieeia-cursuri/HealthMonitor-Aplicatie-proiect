-- =====================================================================
-- Aplicatia web HealthMonitor - drepturile serverului (lucrarea 6)
-- Serverul (api/) se conecteaza ca hm_app, cu drepturi minime.
-- 1. procedura de inregistrare a masuratorilor intoarce id-ul masuratorii
--    si ruleaza cu drepturile proprietarului (SECURITY DEFINER);
-- 2. hm_app poate adauga masuratori NUMAI prin procedura;
-- 3. hm_app primeste dreptul de stergere a pacientilor (folosit de API).
-- Script idempotent; se ruleaza dupa 01..06 (la o baza noua il ruleaza initdb).
-- =====================================================================

-- 1. Procedura, cu parametrul INOUT p_id ---------------------------------
--    Varianta veche (fara p_id) se sterge: altfel ar exista doua proceduri
--    cu acelasi nume, iar un apel cu 4 argumente ar fi ambiguu.
DROP PROCEDURE IF EXISTS sp_inregistreaza_masurare(varchar, varchar, numeric, timestamptz);

CREATE OR REPLACE PROCEDURE sp_inregistreaza_masurare(
    p_serie      varchar,
    p_cod_param  varchar,
    p_valoare    numeric,
    p_moment     timestamptz DEFAULT now(),
    INOUT p_id   bigint DEFAULT NULL)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public      -- obligatoriu pentru SECURITY DEFINER
AS $$
DECLARE
    v_disp  dispozitive%ROWTYPE;
    v_param integer;
BEGIN
    SELECT * INTO v_disp FROM dispozitive WHERE serie = p_serie;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Dispozitiv necunoscut: %', p_serie;
    END IF;
    IF NOT v_disp.activ OR v_disp.pacient_id IS NULL THEN
        RAISE EXCEPTION 'Dispozitivul % nu este activ / asignat', p_serie;
    END IF;

    SELECT dp.parametru_id INTO v_param
    FROM dispozitiv_parametri dp
    JOIN parametri p ON p.id = dp.parametru_id
    WHERE dp.dispozitiv_id = v_disp.id AND p.cod = p_cod_param;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Dispozitivul % nu masoara parametrul %', p_serie, p_cod_param;
    END IF;

    -- fara moment (NULL), se foloseste ceasul bazei de date
    INSERT INTO masuratori (pacient_id, dispozitiv_id, parametru_id, valoare, masurat_la)
    VALUES (v_disp.pacient_id, v_disp.id, v_param, p_valoare, coalesce(p_moment, now()))
    RETURNING id INTO p_id;
END;
$$;

-- 2. Masuratorile si alarmele se scriu numai prin procedura --------------
--    Triggerele declansate de INSERT-ul din procedura ruleaza tot cu
--    drepturile proprietarului, deci alarmele se creeaza in continuare.
REVOKE INSERT ON masuratori FROM hm_app;
REVOKE INSERT ON alarme     FROM hm_app;
REVOKE ALL ON PROCEDURE sp_inregistreaza_masurare(varchar, varchar, numeric, timestamptz, bigint) FROM PUBLIC;
GRANT EXECUTE ON PROCEDURE sp_inregistreaza_masurare(varchar, varchar, numeric, timestamptz, bigint) TO hm_app;

-- 3. Stergerea pacientilor (DELETE /api/pacienti/:id, lucrarea 5) ---------
--    Masuratorile, alarmele si consultatiile pacientului se sterg in cascada
--    de baza de date (ON DELETE CASCADE), fara drepturi suplimentare.
GRANT DELETE ON pacienti TO hm_app;
