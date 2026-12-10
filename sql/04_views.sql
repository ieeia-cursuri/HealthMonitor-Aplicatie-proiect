-- =====================================================================
-- HealthMonitor DB - view-uri folosite de aplicatia web (semestrul 2)
-- Anexa A a indrumarului "Aplicatia web HealthMonitor": scriptul provine din
-- proiectul HealthMonitor DB (github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect).
-- HealthMonitor DB, lucrarea 10: view-uri si view-uri materializate.
-- Script idempotent: CREATE OR REPLACE / DROP IF EXISTS.
-- =====================================================================

-- Ultima valoare masurata pentru fiecare pacient si parametru
CREATE OR REPLACE VIEW v_ultima_masurare AS
SELECT DISTINCT ON (m.pacient_id, m.parametru_id)
       m.pacient_id, pc.nume || ' ' || pc.prenume AS pacient,
       p.cod, p.denumire, p.unitate,
       m.valoare, m.masurat_la,
       CASE WHEN m.valoare < p.prag_min THEN 'SUB_PRAG'
            WHEN m.valoare > p.prag_max THEN 'PESTE_PRAG'
            ELSE 'NORMAL' END AS stare
FROM masuratori m
JOIN parametri p  ON p.id  = m.parametru_id
JOIN pacienti  pc ON pc.id = m.pacient_id
ORDER BY m.pacient_id, m.parametru_id, m.masurat_la DESC;

-- Statistici zilnice pe pacient si parametru
CREATE OR REPLACE VIEW v_statistici_zilnice AS
SELECT m.pacient_id, p.cod, p.unitate,
       date_trunc('day', m.masurat_la)::date       AS zi,
       count(*)                                     AS nr_valori,
       min(m.valoare)                               AS minim,
       max(m.valoare)                               AS maxim,
       round(avg(m.valoare), 2)                     AS medie,
       round(stddev_samp(m.valoare), 2)             AS abatere_std,
       count(*) FILTER (WHERE m.valoare NOT BETWEEN p.prag_min AND p.prag_max)
                                                    AS nr_anormale
FROM masuratori m
JOIN parametri p ON p.id = m.parametru_id
GROUP BY m.pacient_id, p.cod, p.unitate, date_trunc('day', m.masurat_la);

-- Alarme neconfirmate, cu tot contextul necesar medicului
CREATE OR REPLACE VIEW v_alarme_active AS
SELECT a.id AS alarma_id, a.tip, a.generata_la,
       pc.id AS pacient_id, pc.nume || ' ' || pc.prenume AS pacient,
       pc.medic_id,
       p.cod, p.unitate, m.valoare, p.prag_min, p.prag_max, m.masurat_la
FROM alarme a
JOIN masuratori m ON m.id  = a.masuratoare_id
JOIN parametri  p ON p.id  = m.parametru_id
JOIN pacienti  pc ON pc.id = m.pacient_id
WHERE a.confirmata_la IS NULL;

-- Fisa pacientului, pentru pagina pacientului din aplicatia web
CREATE OR REPLACE VIEW v_fisa_pacient AS
SELECT pc.id, pc.cnp, pc.nume, pc.prenume, pc.data_nasterii,
       extract(year FROM age(pc.data_nasterii))::int AS varsta,
       pc.sex, pc.telefon,
       md.nume || ' ' || md.prenume AS medic, md.specialitate,
       (SELECT count(*) FROM dispozitive d WHERE d.pacient_id = pc.id)          AS nr_dispozitive,
       (SELECT max(c.data_consultatie) FROM consultatii c WHERE c.pacient_id = pc.id) AS ultima_consultatie
FROM pacienti pc
JOIN medici md ON md.id = pc.medic_id;

-- View materializat: statisticile zilnice, calculate o singura data
-- si citite rapid; se reimprospateaza explicit (de exemplu, o data pe noapte).
DROP MATERIALIZED VIEW IF EXISTS mv_statistici_zilnice;
CREATE MATERIALIZED VIEW mv_statistici_zilnice AS
SELECT * FROM v_statistici_zilnice;
