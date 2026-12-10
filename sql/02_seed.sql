-- =====================================================================
-- HealthMonitor DB - date de referinta (profil CARDIAC, exemplu)
-- Anexa A a indrumarului "Aplicatia web HealthMonitor": scriptul provine din
-- proiectul HealthMonitor DB (github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect).
-- HealthMonitor DB, lucrarea 5: popularea bazei de date (DML). Scriptul poate fi rulat din nou.
-- =====================================================================
TRUNCATE alarme, masuratori, dispozitiv_parametri, dispozitive,
         consultatii, pacienti, parametri, medici RESTART IDENTITY CASCADE;

INSERT INTO medici (nume, prenume, specialitate, email, telefon) VALUES
    ('Popescu',  'Andrei', 'Cardiologie',      'andrei.popescu@clinica.ro', '0741000001'),
    ('Ionescu',  'Maria',  'Cardiologie',      'maria.ionescu@clinica.ro',  '0741000002'),
    ('Georgescu','Radu',   'Medicina interna', 'radu.georgescu@clinica.ro', NULL);

INSERT INTO parametri (cod, denumire, unitate, val_min_fizic, val_max_fizic, prag_min, prag_max) VALUES
    ('HR',     'Puls',                        'bpm',   20,  250,   60,  100),
    ('BP_SYS', 'Tensiune arteriala sistolica','mmHg',  50,  260,   90,  140),
    ('BP_DIA', 'Tensiune arteriala diastolica','mmHg', 30,  160,   60,   90),
    ('SPO2',   'Saturatie oxigen',            '%',     50,  100,   94,  100),
    ('TEMP',   'Temperatura corporala',       '°C',    30,   43, 36.1, 37.5);

INSERT INTO pacienti (cnp, nume, prenume, data_nasterii, sex, telefon, adresa, medic_id) VALUES
    ('1500312226701', 'Matei',    'Ion',      DATE '1950-03-12', 'M', '0730111222', 'Iasi, str. Pacurari 10', 1),
    ('2621105226702', 'Rusu',     'Elena',    DATE '1962-11-05', 'F', '0730111333', 'Iasi, bd. Independentei 5', 1),
    ('1710720226703', 'Ciobanu',  'Vasile',   DATE '1971-07-20', 'M', NULL,         'Pascani, str. Garii 3', 2),
    ('2580201226704', 'Lungu',    'Ana',      DATE '1958-02-01', 'F', '0730111444', 'Iasi, str. Sararie 22', 2),
    ('1450918226705', 'Munteanu', 'Gheorghe', DATE '1945-09-18', 'M', '0730111555', 'Harlau, str. Mare 1', 3);

INSERT INTO dispozitive (serie, model, producator, data_instalare, pacient_id) VALUES
    ('HM-CARD-0001', 'CardioBand 2', 'MedSense', DATE '2027-09-01', 1),
    ('HM-CARD-0002', 'CardioBand 2', 'MedSense', DATE '2027-09-01', 2),
    ('HM-CARD-0003', 'CardioBand 2', 'MedSense', DATE '2027-09-03', 3),
    ('HM-CARD-0004', 'CardioBand 2', 'MedSense', DATE '2027-09-05', 4),
    ('HM-THERM-001', 'ThermoPatch',  'BioTemp',  DATE '2027-09-05', 4),
    ('HM-CARD-0005', 'CardioBand 2', 'MedSense', DATE '2027-09-07', 5),
    ('HM-CARD-0099', 'CardioBand 2', 'MedSense', NULL,              NULL);  -- in stoc

-- CardioBand masoara puls, tensiune si SpO2; ThermoPatch masoara temperatura
INSERT INTO dispozitiv_parametri (dispozitiv_id, parametru_id)
SELECT d.id, p.id
FROM dispozitive d
JOIN parametri p ON (d.model = 'CardioBand 2' AND p.cod IN ('HR', 'BP_SYS', 'BP_DIA', 'SPO2'))
                 OR (d.model = 'ThermoPatch'  AND p.cod = 'TEMP');

INSERT INTO consultatii (pacient_id, medic_id, data_consultatie, diagnostic, observatii) VALUES
    (1, 1, TIMESTAMPTZ '2027-09-01 10:00+03', 'Hipertensiune arteriala grad II', 'Se monteaza CardioBand.'),
    (2, 1, TIMESTAMPTZ '2027-09-01 11:30+03', 'Fibrilatie atriala paroxistica', NULL),
    (4, 2, TIMESTAMPTZ '2027-09-05 09:15+03', 'Insuficienta cardiaca', 'Monitorizare si temperatura.');

-- Pacientii 6-10 vin din alt sistem, ca fisier CSV: data/pacienti.csv.
-- Folderul data este montat in container la /data (docker-compose.yml),
-- deci serverul citeste fisierul direct, cu COPY. Medicul este identificat
-- in CSV prin e-mail; il transformam in medic_id printr-un tabel temporar.
CREATE TEMP TABLE t_import (nr serial,              -- ordinea randurilor din fisier
                            cnp char(13), nume varchar(50), prenume varchar(50),
                            data_nasterii date, sex char(1), medic_email varchar(100));
COPY t_import (cnp, nume, prenume, data_nasterii, sex, medic_email)
     FROM '/data/pacienti.csv' WITH (FORMAT csv, HEADER true);

INSERT INTO pacienti (cnp, nume, prenume, data_nasterii, sex, medic_id)
SELECT t.cnp, t.nume, t.prenume, t.data_nasterii, t.sex, m.id
FROM t_import t
JOIN medici m ON m.email = t.medic_email
ORDER BY t.nr;

DROP TABLE t_import;

-- Un medic nou, deocamdata fara pacienti (util la LEFT JOIN, lucrarile 8-9)
INSERT INTO medici (nume, prenume, specialitate, email) VALUES
    ('Stoica', 'Dana', 'Pneumologie', 'dana.stoica@clinica.ro');

-- Inca doua consultatii, recente (in total 5)
INSERT INTO consultatii (pacient_id, medic_id, data_consultatie, diagnostic) VALUES
    (3, 2, now() - interval '5 days', 'Tahicardie sinusala'),
    (5, 3, now() - interval '2 days', 'Hipertensiune arteriala grad I');
