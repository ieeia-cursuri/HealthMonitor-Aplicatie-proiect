-- =====================================================================
-- HealthMonitor DB - generator de masuratori simulate
-- Anexa A a indrumarului "Aplicatia web HealthMonitor": scriptul provine din
-- proiectul HealthMonitor DB (github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect).
-- HealthMonitor DB, lucrarea 6: generarea masuratorilor simulate.
-- Pentru fiecare dispozitiv activ asignat unui pacient si pentru fiecare
-- parametru pe care il masoara, genereaza o valoare la fiecare "pas",
-- pe ultimele "zile" zile pana in momentul curent.
--   valoare = centru + variatie zilnica (sinus) + zgomot (+ anomalii rare)
-- =====================================================================
WITH cfg AS (
    SELECT 7                    AS zile,
           interval '15 minutes' AS pas,
           0.02                 AS prob_anomalie       -- 2% valori anormale
),
momente AS (
    SELECT generate_series(date_trunc('hour', now()) - make_interval(days => cfg.zile),
                           now(),
                           cfg.pas) AS t
    FROM cfg
),
surse AS (                         -- ce pacient, ce dispozitiv, ce parametru
    SELECT d.pacient_id, d.id AS dispozitiv_id, p.*,
           (p.prag_min + p.prag_max) / 2 AS centru,
           (p.prag_max - p.prag_min) / 2 AS semi
    FROM dispozitive d
    JOIN dispozitiv_parametri dp ON dp.dispozitiv_id = d.id
    JOIN parametri p             ON p.id = dp.parametru_id
    WHERE d.activ AND d.pacient_id IS NOT NULL
),
brut AS (
    SELECT s.pacient_id, s.dispozitiv_id, s.id AS parametru_id, m.t,
           s.val_min_fizic, s.val_max_fizic, s.cod,
           CASE
             WHEN random() < (SELECT prob_anomalie FROM cfg) THEN
                  -- anomalie: iese din intervalul normal, in sus sau in jos
                  CASE WHEN random() < 0.5
                       THEN s.prag_max + s.semi * (0.2 + random())
                       ELSE s.prag_min - s.semi * (0.2 + random())
                  END
             ELSE s.centru
                  + 0.4 * s.semi * sin(2 * pi() * extract(hour FROM m.t) / 24)
                  + 0.4 * s.semi * (2 * random() - 1)
           END::numeric AS v           -- random() si sin() intorc double precision
    FROM surse s CROSS JOIN momente m
)
INSERT INTO masuratori (pacient_id, dispozitiv_id, parametru_id, valoare, masurat_la)
SELECT pacient_id, dispozitiv_id, parametru_id,
       round(LEAST(GREATEST(v, val_min_fizic), val_max_fizic),
             CASE WHEN cod = 'TEMP' THEN 1 ELSE 0 END),
       t
FROM brut;
