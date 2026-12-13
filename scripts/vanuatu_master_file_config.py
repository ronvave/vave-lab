"""Vanuatu source and exact supported public fields. Not an approval grant.
The live Public Export Config must separately authorize EACH field below.
Broad phrases (e.g. 'Bibliographic metadata') do not authorize new columns.
"""
SPREADSHEET_ID = '1jfS6Yqyy559kLdoeKW4F4t8RhyBooXpCiwOMukxpPW0'
KEYS = {'Scholars':'Scholar ID','Graduate Degrees':'Degree ID','Publications':'Publication ID','Authorship':'Authorship ID','Research Geography':'Geography Record ID','Institutions':'Institution ID'}
PREFIXES = {'Scholars':'VAN-S','Graduate Degrees':'VAN-D','Publications':'VAN-P','Authorship':'VAN-AUTH-','Research Geography':'VAN-G','Institutions':'VAN-'}
FIELDS = {
 'Scholars': ['Scholar ID','Scholar Name','Salutation','Gender','Vital Status','Paternal Province','Paternal Island','Paternal Area Council / Locality','Paternal Village / Community','Maternal Province','Maternal Island','Maternal Area Council / Locality','Maternal Village / Community','Primary Discipline / Field','Current Title / Role','Current Institution','Institution Country','Current Department / Unit','Current Profile URL','ORCID / Researcher ID','Google Scholar URL','Retired','Medical Doctor'],
 'Graduate Degrees': ['Degree ID','Scholar ID','Degree Level','Degree Name','Field / Discipline','Broad Discipline','Original University Name (O_Uni)','Canonical University Name (C_Uni)','University Country','Start Year','Completion Year','Completion Status','Study Mode','Thesis / Dissertation Title','Thesis URL / Handle','Repository URL'],
 'Publications': ['Publication ID','Title','Publication Type','Year','Authors — Full Ordered List','Container / Journal','Volume','Issue','Pages','Publisher / Institution','DOI','Handle / ISBN','Primary URL','Open Access URL / PDF','Abstract','Author Keywords','Indexed Keywords','Language','Country Focus','About Country?','Methodology Tags','Peer Reviewed','License'],
 'Authorship': ['Authorship ID','Publication ID','Scholar ID','Author Position','Author Name as Published','Lead / First Author?'],
 'Research Geography': ['Geography Record ID','Publication ID','Geography Type','Country','Province','Island','Area Council / Locality','Village / Community','Latitude','Longitude'],
 'Institutions': ['Institution ID','Canonical Institution (C_Uni)','Country','City / Locality','Latitude','Longitude','Website'],
 'Study Pathways': ['Pathway ID','Scholar ID',"Master's Degree ID",'PhD Degree ID'],
 'Admin enrichment': ['photo','summary','sources','keywords','sector','institutionUrl','departmentUrl'],
 # Panel B5 University careers (Positions tab). Public Display Approved is a filter, not an exported field.
 'Positions': ['Position ID','Scholar ID','Title (verbatim)','Leadership Title (verbatim)','Standardized Academic Rank','Institution','Department / Unit','Institution Country','Start Year','End Year','Role Status'],
 # Panel A3 curated stories (News tab). Show on Dashboard is a publish switch, not an exported field.
 'News': ['News ID','Scholar ID','Scholar Display Name','Category','Headline','Outlet','Publication Date','Article URL','Image URL','Image Credit','Summary','Also Covered By','Announcement Type','Event Time','Event Location'],
}
REQUIRED = {
 'Scholars':['Scholar ID','Scholar Name','Identity Verification Status','Public Display Approved'],
 'Graduate Degrees':['Degree ID','Scholar ID','Degree Level','Completion Status','Verification Status','Public Display Approved'],
 'Publications':['Publication ID','Title','Publication Type','Verification Status','Public Display Approved'],
 'Authorship':['Authorship ID','Publication ID','Scholar ID','Verification Status'],
 'Research Geography':['Geography Record ID','Publication ID','Verification Status','Public Display Approved'],
 'Institutions':['Institution ID','Canonical Institution (C_Uni)','Active'],
}
FORBIDDEN = {'Added By','Added On','Notes','Identity Evidence','Identity Source URL','Record Notes','Community / Ancestral Notes','Scholar Share Token','Source Basis','Name Variants / Aliases','Submitter Email','Submitter Name','Attachments JSON','Evidence','Evidence / Notes','Coding Basis / Evidence','Source URL / Note'}
STATUSES = {'Verified','Probable','Unresolved','Excluded','Pending','Rejected','Unknown / verify','Not checked'}
PROVINCES = {'Torba','Sanma','Penama','Malampa','Shefa','Tafea'}
COUNTRY_ALIASES = {'Nauru':'Naoero','Naoero':'Naoero','USA':'United States','United States of America':'United States','UK':'United Kingdom'}
# Schema-alignment compatibility (Phase 2, 2026-10-21): Master headers now use the
# shared reference-schema names. Records keep their established internal/public keys
# so the dashboard bundle and Public Export Config decisions are unchanged.
# Applied only when the new header is present; old headers still work.
LEGACY_HEADERS = {
 'Scholars': {'Lineage / Provenance Notes':'Community / Ancestral Notes','Current Leadership Category':'Leadership Category','Current Leadership Level':'Leadership Level','ORCID':'ORCID / Researcher ID','Living Status':'Vital Status'},
 'Publications': {'Open Access URL':'Open Access URL / PDF','Keywords':'Author Keywords'},
 'Authorship': {'Reconciliation Notes':'Evidence / Notes'},
 'Research Geography': {'Village / Site':'Village / Community'},
}
OUTPUT_NAME = 'vanuatu-master-bundle.json.enc'
