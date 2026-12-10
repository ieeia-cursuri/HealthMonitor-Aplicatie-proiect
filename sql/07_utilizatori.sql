-- =====================================================================
-- Aplicatia web HealthMonitor - conturile utilizatorilor (lucrarea 8)
-- Doua roluri: ADMIN (gestioneaza pacientii, vede tot) si MEDIC (vede si
-- confirma doar datele pacientilor lui). Contul unui medic este legat de
-- inregistrarea lui din tabela medici.
-- Parola se pastreaza doar ca hash bcrypt (functia crypt din extensia pgcrypto).
-- Se ruleaza dupa 01..06 (la o baza noua il ruleaza initdb). Scriptul sterge
-- si recreeaza tabela, deci conturile se pierd la o noua rulare.
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS utilizatori;
CREATE TABLE utilizatori (
    id           integer GENERATED ALWAYS AS IDENTITY,
    email        varchar(100) NOT NULL,
    parola_hash  varchar(100) NOT NULL,
    rol          varchar(10)  NOT NULL,
    medic_id     integer,
    activ        boolean      NOT NULL DEFAULT true,
    creat_la     timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_utilizatori        PRIMARY KEY (id),
    CONSTRAINT uk_utilizatori_email  UNIQUE (email),
    CONSTRAINT ck_utilizatori_rol    CHECK (rol IN ('ADMIN', 'MEDIC')),
    CONSTRAINT ck_utilizatori_medic  CHECK ((rol = 'MEDIC') = (medic_id IS NOT NULL)),
    CONSTRAINT fk_utilizatori_medic  FOREIGN KEY (medic_id) REFERENCES medici (id)
);

-- conturi de test: parola fiecaruia este "parola123" (doar pentru laborator)
INSERT INTO utilizatori (email, parola_hash, rol, medic_id) VALUES
    ('admin@clinica.ro',          crypt('parola123', gen_salt('bf', 10)), 'ADMIN', NULL),
    ('andrei.popescu@clinica.ro', crypt('parola123', gen_salt('bf', 10)), 'MEDIC', 1),
    ('maria.ionescu@clinica.ro',  crypt('parola123', gen_salt('bf', 10)), 'MEDIC', 2);

-- serverul doar citeste conturile (verifica parola la autentificare)
GRANT SELECT ON utilizatori TO hm_app;
