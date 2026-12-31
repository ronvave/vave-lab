"""Writes config.js for the country-add-records function from the country Master configs.
Usage: python3 build_config.py columns.json   (columns: list of {s: schema, t: table, n: column, d: data type})"""
import importlib, json, sys
from pathlib import Path
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parents[1]))
def groups(name, attr='CONFEDERACIES'): return {k: list(v) for k, v in getattr(importlib.import_module(name + '_master_file_config'), attr).items()}
def ids(s, d, p, a, g): return dict(zip(('scholar', 'degree', 'publication', 'authorship', 'research_geography'), (s, d, p, a, g)))
PHD, PHD2, MA = 'PhD / Doctorate', 'PhD/Doctorate', "Master's"
FM, FT, WK = ['Female', 'Male'], ['Fafine', 'Tāne'], ['Wahine', 'Kāne']
def two(cols, swap): return {'f': cols, 'm': [[c.replace('paternal', 'maternal').replace(*swap) if swap else c.replace('paternal', 'maternal'), *r] for c, *r in cols]}
C = {}
C['cook'] = dict(name='Cook Islands', people='Cook Islands Māori', phd=PHD, high='PhD / Doctorate', gender=FM, alive='Living', lock=20261223, groups=groups('cook'),
  ids=ids(['COK-S',4],['COK-D',4],['COK-P',6],['COK-AUTH-BIB-',5],['COK-GEO',4]), new=dict(review_status='Verified', roster_tier='Verified', identity_verification_status='Verified'),
  home=two([['paternal_island','Island','place'],['paternal_island_council_puna','Island council or puna','text'],['paternal_village_tapere','Village or tapere','text']],None), auto='paternal_island_group', notes='lineage_provenance_notes',
  study=dict(word='islands', place='island', group='island_group'), project='Cook Islands', degree_project='12_Cook Islands Scholar Database')
C['tonga'] = dict(name='Tonga', people='Tongan', phd=PHD2, high='PhD', gender=['Fefine','Tangata'], alive='Alive / current record', lock=20261231, groups=groups('tongan'),
  ids=ids(['TNG-S',4],['TNG-D',4],['TNG-PUB',4],['TNG-AUT',4],['TNG-GEO',4]), new=dict(review_status='Keep — Tongan', roster_tier='Core confirmed', identity_verification_status='Verified'),
  home=two([['paternal_island_division','Island division','group'],['district_paternal','District','place'],['specific_island_paternal','Specific island','text'],['village_town_paternal_kolo','Village or town (kolo)','text']],None), auto='paternal_island_division', notes='lineage_provenance_notes',
  study=dict(word='districts', place='district', group='island_division_auto_from_district', whole='all or part of the island group', national='tonga_no_district_specified'), pg='Completed', about='Tonga', tags=['tagged_tonga','tagged_tongan'],
  columns={"Tongatapu":'tongatapu',"Vava'u":'vavau',"Ha'apai":'haapai',"'Eua":'eua',"Ongo Niua":'ongo_niua',"Kolofo'ou":'kolofoou',"Kolomotu'a":'kolomotua',"Vaini":'vaini',"Tatakamotonga":'tatakamotonga',"Lapaha":'lapaha',"Nukunuku":'nukunuku',"Kolovai":'kolovai',"Neiafu":'neiafu',"Pangaimotu":'pangaimotu',"Hahake":'hahake',"Leimatu'a":'leimatua',"Hihifo":'hihifo',"Motu":'motu',"Pangai":'pangai_lifuka',"Foa":'foa',"Lulunga":'lulunga',"Mu'omu'a":'muomua',"Ha'ano":'haano',"'Uiha":'uiha',"'Eua Motu'a":'eua_motua',"'Eua Fo'ou":'eua_foou',"Niuatoputapu":'niuatoputapu',"Niuafo'ou":'niuafoou'})
sol = groups('solomon', 'PROVINCE_GROUPS')
C['solomon'] = dict(name='Solomon Islands', people='Solomon Islander', phd='PhD', high='PhD', gender=FM, alive='Alive', lock=20261232, groups={'Provinces and Honiara': list(sol)}, wards=sorted({w for v in sol.values() for w in v}),
  ids=ids(['SOL-S',4],['SOL-D',4],['SOL-P',6],['SOL-AUTH',4],['SOL-GEO',4]), new=dict(review_status='Verified', roster_tier='Core', inclusion_status='Included', solomon_islander_status='Indigenous Solomon Islander', identity_verification_status='Verified'),
  home=two([['paternal_province_city_area','Province or Honiara','place'],['paternal_ward','Ward','list','wards'],['paternal_specific_island','Island','text'],['paternal_village_community','Village or community','text']],None), notes='lineage_provenance_notes',
  study=dict(word='provinces', place='province_city_area', scale='geography_scale', scales=['Province title scope','','Country-level title scope']))
C['vanuatu'] = dict(name='Vanuatu', people='Ni-Vanuatu', phd=PHD, high=PHD, gender=FM, alive='Living', lock=20261233, groups={'Provinces': ['Torba','Sanma','Penama','Malampa','Shefa','Tafea']},
  ids=ids(['VAN-S',4],['VAN-D',4],['VAN-P',6],['VAN-AUTH-',5],['VAN-GEO',4]), new=dict(review_status='Verified', roster_tier='Verified', identity_verification_status='Verified'),
  home=two([['paternal_province','Province','place'],['paternal_island','Island','text'],['paternal_area_council_locality','Area council or locality','text'],['paternal_village_community','Village or community','text']],None), notes='lineage_provenance_notes',
  study=dict(word='provinces', place='province'), pg='Completed', project='Vanuatu', degree_project='Vanuatu')
C['samoa'] = dict(name='Samoa', people='Samoan', phd='PhD', high='PhD', gender=FT, alive='Alive', lock=20261234, groups=groups('samoa'),
  ids=ids(['WSM-S',4],['WSM-DEG',4],['WSM-PUB',4],['WSM-AUTH',4],['WSM-GEO',4]), new=dict(review_status='Verified', roster_tier='Indigenous Samoan', inclusion_status='Included', samoan_status='Verified', identity_verification_status='Verified'),
  home=two([['statistical_region_paternal','Region','group'],['political_census_district_paternal','District','place'],['traditional_itumalo_paternal','Traditional itūmālō','text'],['specific_island_paternal','Island','text'],['village_paternal','Village (nuʻu)','text']],None), auto='statistical_region_paternal', notes='lineage_provenance_notes',
  study=dict(word='districts', place='political_census_district', group='statistical_region', whole='region only', scale='scale', scales=['District','Region','Country']), year2='completion_year')
C['solomon']['year2'] = 'graduation_year'
haw = groups('hawaii')
C['hawaii'] = dict(name='Hawaiʻi', people='Native Hawaiian', country='United States', phd=PHD2, high=PHD2, gender=WK, alive='Alive', lock=20261235, groups=haw,
  ids=ids(['HAW-S',4],['HAW-DEG',4],['HAW-PUB',4],['HAW-AUTH',4],['HAW-GEO',4]), new=dict(review_status='Confirmed Native Hawaiian'), identity=['Verified — owner-confirmed identity','Verified — public explicit identity'],
  home=two([['island_paternal','Island (mokupuni)','group'],['moku_paternal','Moku','place'],['ahupuaa_paternal','Ahupuaʻa','text'],['locality_site_paternal','Locality','text']],None), auto='island_paternal', notes='provenance_evidence_notes',
  study=dict(word='islands', place='hawaii_island', islands=1, nationalValue='Hawaiʻi—location unspecified'), tags=['tagged_hawaii','tagged_native_hawaiian'])
fsm = [['community_affiliation_1_state','State','group'],['community_affiliation_1_municipality','Municipality or outer island','place'],['community_affiliation_1_island_atoll','Island or atoll','text'],['community_affiliation_1_village','Village','text'],['community_affiliation_1_ethnicity','Ethnicity','list','ethnicities']]
C['fsm'] = dict(name='Federated States of Micronesia', people='FSM Indigenous', phd=PHD, high='PhD', gender=FM, alive='Living', lock=20261236, groups=groups('fsm'), prof=1, lists=dict(ethnicities=["Yapese", "Ulithian", "Woleaian", "Satawalese", "Chuukese", "Mortlockese", "Pohnpeian", "Sapwuahfikese", "Pingelapese", "Mwoakilese", "Nukuoroan", "Kapingamarangian", "Kosraean"]),
  ids=ids(['FSM-S',4],['FSM-D',4],['FSM-P',6],['FSM-AUTH-',6],['FSM-GEO-',6]), new=dict(review_status='Verified', roster_tier='Core', identity_verification_status='Verified', country='Federated States of Micronesia'),
  home={'f': fsm, 'm': [[c.replace('_1_','_2_'), *r] for c, *r in fsm]}, auto='community_affiliation_1_state', sides=['First home community','Second home community'], notes='lineage_provenance_notes',
  study=dict(word='states', place='state', states=1, extra=dict(geography_type='Research focus')), project='Federated States of Micronesia', degree_project='Federated States of Micronesia')
asm = {k.replace(' District',''): v for k, v in groups('asm').items()}
C['asm'] = dict(name='American Samoa', people='American Samoan', phd=PHD2, high='PhD', gender=FT, alive='Alive', lock=20261237, groups=asm,
  ids=ids(['ASM-S',4],['ASM-D',4],['ASM-P',4],['ASM-AU',4],['ASM-GEO',4]), new=dict(review_status='Keep — verified American Samoan ancestry', roster_tier='Verified', identity_verification_status='Verified'),
  home=two([['paternal_district','District','group'],['paternal_county','County','place'],['paternal_island','Island','text'],['paternal_village','Village','text']],None), auto='paternal_district', notes='ancestry_identity_evidence_notes',
  study=dict(word='counties', place='county', group='american_samoa_district'), tags=['tagged_american_samoa','tagged_american_samoan_scholar'], unknownYear='Completed, year unverified')
C['png'] = dict(name='Papua New Guinea', people='Papua New Guinean', phd=PHD2, high=PHD2, gender=FM, alive='Alive', lock=20261238, groups=groups('png'),
  ids=ids(['PNG-S',4],['PNG-D',4],None,['PNG-AUTH',5],['PNG-GEO',4]), new=dict(review_status='Verified', roster_tier='Core', identity_verification_status='Verified', paternal_region='Unclassified'),
  home=two([['province_paternal','Province','place'],['district_paternal','District','text'],['island_paternal','Island','text'],['village_paternal','Village','text']],None), auto='paternal_region', notes='home_area_provenance_notes',
  study=dict(word='provinces', place='province', group='region_auto_from_province', national='papua_new_guinea_no_province_specified'), tags=['tagged_png','tagged_papua_new_guinean'],
  columns=dict(zip([p for v in groups('png').values() for p in v], 'central gulf milne_bay oro_northern western_fly national_capital_district chimbu_simbu eastern_highlands enga hela jiwaka southern_highlands western_highlands east_sepik madang morobe sandaun_west_sepik east_new_britain manus new_ireland west_new_britain autonomous_region_of_bougainville'.split())))
nz = groups('nz')
C['nz'] = dict(name='New Zealand', people='Māori', phd=PHD2, high=PHD2, gender=FM, alive='Alive', lock=20261239, groups=nz, prof=1,
  ids=ids(['NZ-S-',4],['NZ-D-',4],['NZ-P-',4],['NZ-AUTH-',4],['NZ-GEO-',4]), new=dict(identity_verification_status='Source reviewed', paternal_iwi_region='Unclassified'),
  home=two([['iwi_paternal','Iwi','places'],['rohe_paternal','Rohe','text'],['island_paternal','Island','text'],['marae_paternal','Marae','text']],None), auto='paternal_iwi_region', notes='iwi_provenance_notes',
  study=dict(word='iwi', place='iwi', group='iwi_region_auto_from_iwi', national='new_zealand_no_iwi_specified'), tags=['tagged_new_zealand','tagged_maori'], groupColumns=1)
NZ = [('Tokerau','te_tai_tokerau_tamaki_makaurau'),('Hauraki','hauraki'),('Waikato','waikato_te_rohe_potae'),('Arawa','te_arawa_taupo'),('Tauranga','tauranga_moana_mataatua'),('Rāwhiti','te_tai_rawhiti'),('Matau','te_matau_a_maui_wairarapa'),('Taranaki','taranaki'),('Whanganui/','whanganui_rangitikei'),('Manawatū','manawatu_horowhenua_te_whanganui_a_tara'),('Waipounamu','te_waipounamu_wharekauri')]
C['nz']['columns'] = {}
for key, col in NZ:
    hit = [g for g in nz if key.lower() in g.lower()]
    assert len(hit) == 1, (key, hit, list(nz))
    C['nz']['columns'][hit[0]] = col
C['nz']['groupUnique'] = {i: g for g, v in nz.items() for i in v}
del C['nz']['groupUnique']
def side(cols): return two(cols, None)
five = [
 ('kiribati','kir','Kiribati','I-Kiribati',PHD,20261242,['KIR-P',6],['KIR-AUTH-BIB-',5],dict(roster_tier='Verified'),
  [['paternal_island_group','Island group','group'],['paternal_island_atoll','Island','place'],['paternal_island_council','Island council','text'],['paternal_village_community','Village or community','text']],
  dict(word='islands', place='island_atoll', group='island_group', whole='the whole island group')),
 ('marshall','mhl','Marshall Islands','Marshallese',PHD,20261243,['MHL-P',6],['MHL-AUTH',4],dict(roster_tier='Verified'),
  [['paternal_island_chain','Island chain','group'],['paternal_atoll_island','Atoll or island','place'],['paternal_municipality_local_government','Local government','text'],['paternal_village_community','Village or community','text']],
  dict(word='atolls and islands', place='atoll_island', group='island_chain', whole='the whole island chain')),
 ('naoero','nro','Naoero','dei-Naoero',PHD2,20261240,None,['NRO-AUTH',4],{},
  [['paternal_constituency','Constituency','group'],['district_paternal','District','place'],['village_paternal','Village','text'],['location_paternal','Location','text']],
  dict(word='districts', place='district', national='naoero_no_district_specified')),
 ('palau','plw','Palau','Palauan',PHD,20261244,['PLW-P',6],['PLW-AUTH-',5],dict(roster_tier='Verified'),
  [['paternal_state','State','group'],['paternal_hamlet','Hamlet','place'],['paternal_island','Island','text'],['paternal_village_community','Village or community','text']],
  dict(word='states and hamlets', place='hamlet', group='state', whole='the whole state')),
 ('tuvalu','tuv','Tuvalu','Tuvaluan',PHD,20261241,['TUV-P',6],['TUV-AUTH-BIB-',5],dict(roster_tier='Verified Indigenous scholar'),
  [['paternal_island_atoll','Island','group'],['paternal_village_community','Village','place'],['paternal_kaupule_locality','Kaupule or locality','text']],
  dict(word='islands and villages', place='village_site', group='island_atoll', whole='the whole island'))]
for w, k, name, people, phd, lock, pub, auth, new, home, study in five:
    K = k.upper()
    C[w] = dict(name=name, people=people, phd=phd, high=phd, gender=FM, alive='Living', lock=lock, groups=groups(k), prof=1,
      ids=ids([K+'-S',4],[K+'-D',4],pub,auth,[K+'-GEO',4]), new=dict(review_status='Verified', identity_verification_status='Verified', **new),
      home=side(home), auto=home[0][0], notes='home_area_provenance_notes' if k == 'nro' else 'lineage_provenance_notes', study=study, project=name, degree_project=name)
C['tuvalu']['pg'] = 'Completed'
C['naoero'].update(tags=['tagged_naoero','tagged_naoero_13'], columns={p: p.lower() for v in C['naoero']['groups'].values() for p in v})
cols = {}
for r in json.load(open(sys.argv[1])):
    if r['s'] in C and r['t'] in ('scholar','degree','publication','authorship','research_geography'):
        cols.setdefault(r['s'], {}).setdefault(r['t'], {})[r['n']] = {'boolean':'b','integer':'n','numeric':'n'}.get(r['d'], 't')
for c, v in C.items():
    have = cols[c]
    for side in 'fm':
        for f in v['home'][side]: assert f[0] in have['scholar'], (c, f[0])
    for x in [v.get('auto'), v['notes'], *v['new']]: assert not x or x in have['scholar'], (c, x)
    for x in [*v.get('tags', []), *v.get('columns', {}).values(), v['study'].get('national')]: assert not x or x in have['publication'], (c, x)
    for x in [v['study']['place'], v['study'].get('group'), v['study'].get('scale')]: assert not x or x in have['research_geography'], (c, x)
    v['cols'] = have
(here / 'config.js').write_text('// Generated by build_config.py. Do not edit by hand.\nexport const CONFIG = ' + json.dumps(C, ensure_ascii=False, separators=(',', ':')) + ';\n')
print({c: sum(map(len, v['groups'].values())) for c, v in C.items()})
