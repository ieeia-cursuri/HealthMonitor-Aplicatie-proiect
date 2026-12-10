-- =====================================================================
-- Filtru pandoc pentru documentul Word al proiectului.
-- Reface elementele din modelul Word (model/*.docx):
--   * pagina de garda si cuprinsul;
--   * blocurile de cod: tabel cu o celula, fundal gri-albastru, Consolas;
--   * casetele GitHub ([!NOTE], [!WARNING], [!TIP], [!IMPORTANT])
--     devin casete colorate: Observatie, Atentie, Tema, Livrabil;
--   * <details><summary>X</summary> devine un titlu de paragraf X;
--   * fiecare capitol (titlu de nivel 1) incepe pe pagina noua;
--   * comentariul HTML <!-- include cale/fisier --> este inlocuit cu
--     continutul fisierului, ca bloc de cod (pe GitHub ramane invizibil,
--     iar langa el este un link spre fisier).
-- Metadatele folosite: etapa (ex. "etapa-03").
-- =====================================================================

local function esc(s)
  return (s:gsub('&', '&amp;'):gsub('<', '&lt;'):gsub('>', '&gt;'))
end

local function raw(x) return pandoc.RawBlock('openxml', x) end

local LINIE_SPATIU = '<w:spacing w:before="0" w:after="0"/>'

-- paragraf simplu, centrat, pentru pagina de garda
local function p_garda(text, rpr, ppr)
  return '<w:p><w:pPr>' .. (ppr or '') .. '<w:jc w:val="center"/></w:pPr>' ..
         '<w:r><w:rPr>' .. rpr .. '</w:rPr><w:t xml:space="preserve">' .. esc(text) ..
         '</w:t></w:r></w:p>'
end

local function pagina_garda(etapa)
  local x = {}
  table.insert(x, p_garda('Aplicația web HealthMonitor',
    '<w:b/><w:bCs/><w:color w:val="1F4E79"/><w:sz w:val="44"/><w:szCs w:val="44"/>',
    '<w:spacing w:before="2600"/>'))
  table.insert(x, p_garda('Îndrumar de laborator',
    '<w:sz w:val="36"/><w:szCs w:val="36"/>', '<w:spacing w:before="200"/>'))
  table.insert(x, p_garda('Monitorizarea la distanță a pacienților',
    '<w:b/><w:bCs/><w:sz w:val="30"/><w:szCs w:val="30"/>',
    '<w:pBdr><w:top w:val="single" w:sz="8" w:space="12" w:color="1F4E79"/></w:pBdr><w:spacing w:before="600"/>'))
  table.insert(x, p_garda('Server, interfață web, timp real, livrare cu Docker',
    '<w:i/><w:iCs/><w:sz w:val="24"/><w:szCs w:val="24"/>', '<w:spacing w:before="120"/>'))
  table.insert(x, p_garda('TypeScript · NestJS · Prisma · React · Vite · WebSocket · Docker',
    '<w:color w:val="595959"/><w:sz w:val="22"/><w:szCs w:val="22"/>', '<w:spacing w:before="120"/>'))
  table.insert(x, p_garda('Ediția 2027',
    '<w:sz w:val="24"/><w:szCs w:val="24"/>', '<w:spacing w:before="3000"/>'))
  if etapa and etapa ~= '' then
    table.insert(x, p_garda('Versiunea de la ' .. etapa .. ' – github.com/ieeia-cursuri/HealthMonitor-Aplicatie-proiect',
      '<w:color w:val="595959"/><w:sz w:val="18"/><w:szCs w:val="18"/>', '<w:spacing w:before="120"/>'))
  end
  -- cuprinsul: un camp TOC pe care Word il actualizeaza la deschidere
  table.insert(x, '<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:after="200"/></w:pPr>' ..
    '<w:r><w:rPr><w:b/><w:bCs/><w:color w:val="1F4E79"/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr>' ..
    '<w:t>Cuprins</w:t></w:r></w:p>')
  table.insert(x, '<w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r>' ..
    '<w:r><w:instrText xml:space="preserve"> TOC \\h \\o "1-2" </w:instrText></w:r>' ..
    '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' ..
    '<w:r><w:t>Cuprinsul se actualizează la deschidere (sau: click dreapta → Update Field).</w:t></w:r>' ..
    '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>')
  return raw(table.concat(x))
end

-- blocurile de cod -------------------------------------------------------
local function bloc_cod(text)
  local par = {}
  local linii = {}
  for l in (text .. '\n'):gmatch('(.-)\n') do table.insert(linii, l) end
  for i, l in ipairs(linii) do
    local ppr = LINIE_SPATIU
    if i == 1 then ppr = '<w:spacing w:before="80" w:after="0"/>' end
    if i == #linii then ppr = '<w:spacing w:before="0" w:after="80"/>' end
    if #linii == 1 then ppr = '<w:spacing w:before="80" w:after="80"/>' end
    table.insert(par, '<w:p><w:pPr><w:keepLines/>' .. ppr .. '</w:pPr><w:r><w:rPr>' ..
      '<w:rFonts w:ascii="Consolas" w:eastAsia="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>' ..
      '<w:sz w:val="17"/><w:szCs w:val="17"/></w:rPr><w:t xml:space="preserve">' ..
      esc(l) .. '</w:t></w:r></w:p>')
  end
  return raw('<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="8"/></w:rPr></w:pPr></w:p>' ..
    '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>' ..
    '<w:tblLook w:val="04A0"/></w:tblPr><w:tblGrid><w:gridCol w:w="9540"/></w:tblGrid>' ..
    '<w:tr><w:tc><w:tcPr><w:tcW w:w="5000" w:type="pct"/><w:tcBorders>' ..
    '<w:top w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>' ..
    '<w:left w:val="single" w:sz="18" w:space="0" w:color="1F4E79"/>' ..
    '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>' ..
    '<w:right w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/></w:tcBorders>' ..
    '<w:shd w:val="clear" w:color="auto" w:fill="F4F6F9"/>' ..
    '<w:tcMar><w:left w:w="140" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tcMar></w:tcPr>' ..
    table.concat(par) .. '</w:tc></w:tr></w:tbl>' ..
    '<w:p><w:pPr><w:spacing w:before="0" w:after="60"/></w:pPr></w:p>')
end

-- casetele ---------------------------------------------------------------
local CASETE = {
  note      = { titlu = 'Observație', culoare = '2E75B6', fundal = 'EAF1FB' },
  warning   = { titlu = 'Atenție',    culoare = 'C00000', fundal = 'FDECEA' },
  caution   = { titlu = 'Atenție',    culoare = 'C00000', fundal = 'FDECEA' },
  tip       = { titlu = 'Temă pe proiectul propriu', culoare = '548235', fundal = 'EAF6EC' },
  important = { titlu = 'Livrabil',   culoare = '595959', fundal = 'F2F2F2' },
}

local function caseta(tip, continut)
  local c = CASETE[tip]
  local titlu = c.titlu
  -- daca primul paragraf este doar text ingrosat, acela este titlul casetei
  if #continut > 0 and (continut[1].t == 'Para' or continut[1].t == 'Plain') then
    local il = continut[1].content
    if #il == 1 and il[1].t == 'Strong' then
      titlu = pandoc.utils.stringify(il[1])
      table.remove(continut, 1)
    end
  end
  local inceput = '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="8"/></w:rPr></w:pPr></w:p>' ..
    '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblLook w:val="04A0"/></w:tblPr>' ..
    '<w:tblGrid><w:gridCol w:w="9540"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="5000" w:type="pct"/>' ..
    '<w:tcBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="FFFFFF"/>' ..
    '<w:left w:val="single" w:sz="24" w:space="0" w:color="' .. c.culoare .. '"/>' ..
    '<w:bottom w:val="none" w:sz="0" w:space="0" w:color="FFFFFF"/>' ..
    '<w:right w:val="none" w:sz="0" w:space="0" w:color="FFFFFF"/></w:tcBorders>' ..
    '<w:shd w:val="clear" w:color="auto" w:fill="' .. c.fundal .. '"/>' ..
    '<w:tcMar><w:left w:w="160" w:type="dxa"/><w:right w:w="160" w:type="dxa"/></w:tcMar></w:tcPr>' ..
    '<w:p><w:pPr><w:keepNext/><w:spacing w:before="80" w:after="60"/></w:pPr><w:r><w:rPr><w:b/><w:bCs/>' ..
    '<w:color w:val="' .. c.culoare .. '"/></w:rPr><w:t xml:space="preserve">' .. esc(titlu) ..
    '</w:t></w:r></w:p>'
  local blocuri = { raw(inceput) }
  for _, b in ipairs(continut) do table.insert(blocuri, b) end
  -- o celula trebuie sa se termine cu un paragraf
  table.insert(blocuri, raw('<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="8"/></w:rPr></w:pPr></w:p></w:tc></w:tr></w:tbl>' ..
    '<w:p><w:pPr><w:spacing w:before="0" w:after="60"/></w:pPr></w:p>'))
  return blocuri
end

-- -------------------------------------------------------------------------
local primul_capitol = true

return {
  {
    CodeBlock = function(b) return bloc_cod(b.text) end,

    Div = function(d)
      for _, cls in ipairs(d.classes) do
        if CASETE[cls] then
          local continut = {}
          for _, b in ipairs(d.content) do
            if not (b.t == 'Div' and b.classes:includes('title')) then
              table.insert(continut, b)
            end
          end
          return caseta(cls, continut)
        end
      end
    end,

    RawBlock = function(r)
      if r.format == 'html' then
        local cale = r.text:match('^%s*<!%-%-%s*include%s+(%S+)%s*%-%->%s*$')
        if cale then
          local f = io.open(cale, 'r')
          if not f then error('word.lua: nu gasesc fisierul inclus ' .. cale) end
          local text = f:read('a'):gsub('\r\n', '\n'):gsub('\n+$', '')
          f:close()
          return bloc_cod(text)
        end
        local s = r.text:match('<summary>(.-)</summary>')
        if s then
          return pandoc.Para({ pandoc.Strong(pandoc.Str(s)) })
        end
        if r.text:match('^%s*</?details') or r.text:match('^%s*<!%-%-') then
          return {}
        end
      end
    end,

    Header = function(h)
      if h.level == 1 then
        if primul_capitol then
          primul_capitol = false
          return h
        end
        return { raw('<w:p><w:r><w:br w:type="page"/></w:r></w:p>'), h }
      end
    end,
  },
  {
    Pandoc = function(doc)
      local etapa = doc.meta.etapa and pandoc.utils.stringify(doc.meta.etapa) or ''
      table.insert(doc.blocks, 1, pagina_garda(etapa))
      table.insert(doc.blocks, 2, raw('<w:p><w:r><w:br w:type="page"/></w:r></w:p>'))
      return doc
    end,
  },
}
