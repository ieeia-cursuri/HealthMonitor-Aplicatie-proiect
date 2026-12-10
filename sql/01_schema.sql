-- =====================================================================
-- HealthMonitor DB - schema de referinta (PostgreSQL 18)
-- Anexa A a indrumarului "Aplicatia web HealthMonitor": scriptul provine din
-- proiectul HealthMonitor DB (github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect).
-- Script idempotent: poate fi rulat de mai multe ori.
-- HealthMonitor DB, lucrarea 4: tabele si constrangeri (DDL).
-- =====================================================================

DROP TABLE IF EXISTS alarme, masuratori, dispozitiv_parametri, dispozitive,
                     consultatii, pacienti, parametri, medici CASCADE;

-- 1. Medici ------------------------------------------------------------
CREATE TABLE medici (
    id            integer GENERATED ALWAYS AS IDENTITY,
    nume          varchar(50)  NOT NULL,
    prenume       varchar(50)  NOT NULL,
    specialitate  varchar(60)  NOT NULL,
    email         varchar(100) NOT NULL,
    telefon       varchar(15),
    creat_la      timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_medici        PRIMARY KEY (id),
    CONSTRAINT uk_medici_email  UNIQUE (email),
    CONSTRAINT ck_medici_email  CHECK (email LIKE '%_@_%._%')
);

-- 2. Pacienti ----------------------------------------------------------
CREATE TABLE pacienti (
    id             integer GENERATED ALWAYS AS IDENTITY,
    cnp            char(13)    NOT NULL,
    nume           varchar(50) NOT NULL,
    prenume        varchar(50) NOT NULL,
    data_nasterii  date        NOT NULL,
    sex            char(1)     NOT NULL,
    telefon        varchar(15),
    adresa         varchar(200),
    medic_id       integer     NOT NULL,
    creat_la       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_pacienti        PRIMARY KEY (id),
    CONSTRAINT uk_pacienti_cnp    UNIQUE (cnp),
    CONSTRAINT ck_pacienti_cnp    CHECK (cnp ~ '^[1-8][0-9]{12}$'),
    CONSTRAINT ck_pacienti_sex    CHECK (sex IN ('M', 'F')),
    CONSTRAINT ck_pacienti_nast   CHECK (data_nasterii > DATE '1900-01-01'),
    CONSTRAINT fk_pacienti_medic  FOREIGN KEY (medic_id) REFERENCES medici (id)
);

-- 3. Parametri (marimi masurate) ---------------------------------------
--    val_min/max_fizic  = domeniul fizic plauzibil (in afara lui valoarea e o eroare de senzor)
--    prag_min/max       = intervalul normal (in afara lui se genereaza alarma)
CREATE TABLE parametri (
    id            integer GENERATED ALWAYS AS IDENTITY,
    cod           varchar(10)  NOT NULL,
    denumire      varchar(60)  NOT NULL,
    unitate       varchar(15)  NOT NULL,
    val_min_fizic numeric(8,2) NOT NULL,
    val_max_fizic numeric(8,2) NOT NULL,
    prag_min      numeric(8,2) NOT NULL,
    prag_max      numeric(8,2) NOT NULL,
    CONSTRAINT pk_parametri      PRIMARY KEY (id),
    CONSTRAINT uk_parametri_cod  UNIQUE (cod),
    CONSTRAINT ck_parametri_dom  CHECK (val_min_fizic < val_max_fizic),
    CONSTRAINT ck_parametri_prag CHECK (val_min_fizic <= prag_min
                                        AND prag_min < prag_max
                                        AND prag_max <= val_max_fizic)
);

-- 4. Dispozitive -------------------------------------------------------
CREATE TABLE dispozitive (
    id             integer GENERATED ALWAYS AS IDENTITY,
    serie          varchar(20) NOT NULL,
    model          varchar(50) NOT NULL,
    producator     varchar(50),
    data_instalare date,
    pacient_id     integer,                         -- NULL = dispozitiv in stoc
    activ          boolean     NOT NULL DEFAULT true,
    CONSTRAINT pk_dispozitive        PRIMARY KEY (id),
    CONSTRAINT uk_dispozitive_serie  UNIQUE (serie),
    CONSTRAINT fk_dispozitive_pac    FOREIGN KEY (pacient_id) REFERENCES pacienti (id)
                                     ON DELETE SET NULL
);

-- 5. Ce parametri masoara fiecare dispozitiv (relatie N:M) ---------------
CREATE TABLE dispozitiv_parametri (
    dispozitiv_id integer NOT NULL,
    parametru_id  integer NOT NULL,
    CONSTRAINT pk_disp_param  PRIMARY KEY (dispozitiv_id, parametru_id),
    CONSTRAINT fk_dp_disp     FOREIGN KEY (dispozitiv_id) REFERENCES dispozitive (id) ON DELETE CASCADE,
    CONSTRAINT fk_dp_param    FOREIGN KEY (parametru_id)  REFERENCES parametri (id)
);

-- 6. Masuratori --------------------------------------------------------
--    pacient_id se pastreaza explicit: un dispozitiv poate trece in timp
--    de la un pacient la altul, dar masuratoarea apartine pacientului de atunci.
CREATE TABLE masuratori (
    id             bigint       GENERATED ALWAYS AS IDENTITY,
    pacient_id     integer      NOT NULL,
    dispozitiv_id  integer      NOT NULL,
    parametru_id   integer      NOT NULL,
    valoare        numeric(8,2) NOT NULL,
    masurat_la     timestamptz  NOT NULL,
    inregistrat_la timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT pk_masuratori      PRIMARY KEY (id),
    CONSTRAINT fk_mas_pacient     FOREIGN KEY (pacient_id)    REFERENCES pacienti (id) ON DELETE CASCADE,
    CONSTRAINT fk_mas_dispozitiv  FOREIGN KEY (dispozitiv_id) REFERENCES dispozitive (id),
    CONSTRAINT fk_mas_parametru   FOREIGN KEY (parametru_id)  REFERENCES parametri (id),
    CONSTRAINT ck_mas_timp        CHECK (masurat_la <= inregistrat_la + interval '5 minutes')
);

-- 7. Alarme ------------------------------------------------------------
CREATE TABLE alarme (
    id              bigint       GENERATED ALWAYS AS IDENTITY,
    masuratoare_id  bigint       NOT NULL,
    tip             varchar(12)  NOT NULL,
    generata_la     timestamptz  NOT NULL DEFAULT now(),
    confirmata_de   integer,
    confirmata_la   timestamptz,
    CONSTRAINT pk_alarme          PRIMARY KEY (id),
    CONSTRAINT uk_alarme_mas      UNIQUE (masuratoare_id),
    CONSTRAINT ck_alarme_tip      CHECK (tip IN ('SUB_PRAG', 'PESTE_PRAG')),
    CONSTRAINT ck_alarme_confirm  CHECK ((confirmata_de IS NULL) = (confirmata_la IS NULL)),
    CONSTRAINT fk_alarme_mas      FOREIGN KEY (masuratoare_id) REFERENCES masuratori (id) ON DELETE CASCADE,
    CONSTRAINT fk_alarme_medic    FOREIGN KEY (confirmata_de)  REFERENCES medici (id)
);

-- 8. Consultatii -------------------------------------------------------
CREATE TABLE consultatii (
    id               integer GENERATED ALWAYS AS IDENTITY,
    pacient_id       integer     NOT NULL,
    medic_id         integer     NOT NULL,
    data_consultatie timestamptz NOT NULL DEFAULT now(),
    diagnostic       varchar(200),
    observatii       text,
    CONSTRAINT pk_consultatii      PRIMARY KEY (id),
    CONSTRAINT fk_cons_pacient     FOREIGN KEY (pacient_id) REFERENCES pacienti (id) ON DELETE CASCADE,
    CONSTRAINT fk_cons_medic       FOREIGN KEY (medic_id)   REFERENCES medici (id)
);

-- 9. Indexuri (HealthMonitor DB, lucrarea 13) ---------------------------
--    Graficele si ultimele valori cauta dupa (pacient, parametru) si ordoneaza dupa timp;
--    rapoartele pe ultimele ore filtreaza doar dupa timp.
CREATE INDEX ix_mas_pac_param_timp ON masuratori (pacient_id, parametru_id, masurat_la DESC);
CREATE INDEX ix_mas_timp           ON masuratori (masurat_la);
