-- =====================================================================
-- Testul scriptului sql/07_utilizatori.sql (lucrarea 8): conturile de test,
-- parolele pastrate doar ca hash bcrypt, drepturile lui hm_app.
-- =====================================================================
DO $$
BEGIN
    ASSERT (SELECT count(*) FROM utilizatori) = 3, 'cele 3 conturi de test';
    ASSERT (SELECT count(*) FROM utilizatori WHERE rol = 'ADMIN' AND medic_id IS NULL) = 1, 'un administrator';
    ASSERT NOT EXISTS (SELECT 1 FROM utilizatori WHERE parola_hash = 'parola123'), 'parola nu este in clar';
    ASSERT (SELECT bool_and(parola_hash LIKE '$2a$10$%') FROM utilizatori), 'hash bcrypt, cost 10';
    -- verificarea parolei: crypt(parola, hash) refoloseste salt-ul din hash
    ASSERT (SELECT parola_hash = crypt('parola123', parola_hash) FROM utilizatori
            WHERE email = 'andrei.popescu@clinica.ro'), 'parola123 se verifica';
    ASSERT (SELECT parola_hash <> crypt('gresita', parola_hash) FROM utilizatori
            WHERE email = 'andrei.popescu@clinica.ro'), 'o parola gresita nu se verifica';
    ASSERT (SELECT count(DISTINCT parola_hash) FROM utilizatori) = 3, 'aceeasi parola, hash-uri diferite (salt)';

    ASSERT has_table_privilege('hm_app', 'utilizatori', 'SELECT'), 'hm_app citeste conturile';
    ASSERT NOT has_table_privilege('hm_app', 'utilizatori', 'UPDATE'), 'hm_app NU modifica conturile';
END $$;

-- un medic are obligatoriu medic_id; un administrator, nu
DO $$
BEGIN
    BEGIN
        INSERT INTO utilizatori (email, parola_hash, rol) VALUES ('x@clinica.ro', 'x', 'MEDIC');
        RAISE EXCEPTION 'un MEDIC fara medic_id trebuia refuzat';
    EXCEPTION WHEN check_violation THEN
        NULL; -- refuzat, cum trebuie
    END;
END $$;
