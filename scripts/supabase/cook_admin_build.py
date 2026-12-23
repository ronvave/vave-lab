"""Make the function's cook.js from the published review code, so both behave the same.

Run from anywhere; deploy the five files in scripts/supabase/cook-admin/build as the
Supabase function cook-admin (sign-in check off: the function checks sign-in itself).
database.sql is the matching database part."""
import re,subprocess,sys
from pathlib import Path
R=Path(__file__).resolve().parents[2]; H=R/'scripts/supabase/cook-admin'; O=H/'build'; O.mkdir(exist_ok=True)
subprocess.run([sys.executable,str(R/'scripts/build_cook_submission_bundle.py'),'/tmp/cook_bundle.gs'],check=True,stdout=subprocess.DEVNULL)
s=Path('/tmp/cook_bundle.gs').read_text()
a=s.index('var CookJWT = (function(){'); b=s.index((R/'apps-script/vendor/tonga-jwt.gs').read_text().replace('TongaJWT','CookJWT')[-200:],a)+200
s=s[:a]+s[b:]
def once(o,n):
    global s; assert s.count(o)==1,(s.count(o),o[:80]); s=s.replace(o,n)
once("'emailed_to_owner'","'kept_in_database'")
once("'Not imported here; key files emailed to the Owner for separate processing'","'Not imported here; key files kept in the database for separate processing'")
s=re.sub(r"'https://drive\.google\.com/file/d/' \+ fileId \+ '/view'","'admin-file:' + fileId",s)
once("'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1600'","'admin-file:' + fileId")
s=s.replace('v5 (one file). Paste over the whole Code.gs.','v5')
over='''
// ---- differences from the Google version ----
// Sign-in is checked before this code runs (auth.js), so only the result is used here.
cookAuthorize_ = function (payload, action) {
  COOK_REQUEST_ROLE = who ? who.role : ''; ACTOR_LABEL = who ? who.actor : ''; COOK_AUTH_ERROR = '';
  if (who && who.role !== 'owner' && COOK_REVIEW_ACTIONS.indexOf(action) < 0) { COOK_AUTH_ERROR = 'This action is available only to the Owner.'; return false; }
  return !!who;
};
// Headshots, CVs and reference files stay in the database for download in the Admin; no email is sent.
cookAutoEmailKeyFiles_ = function () {};
cookEmailKeyFiles_ = function () { return { sent: false, count: 0 }; };
// "Add a position" did not know the Cook Islands column names, so it was always refused.
vlPosCanon_ = cookCanonHeaders_;
vlPosWriteValue_ = function (field, v) { return cookWriteValue_('Positions', field, v); };
return { doGet: doGet, doPost: doPost, actor: function () { return ACTOR_LABEL; } };
'''
once("st.ownerEmailedAt=cookNow_();o['Structured Submission JSON']=JSON.stringify(st);emailed=true;}","}")
# Approving a proposed degree or position used Fiji's column names, so Cook Islands always refused it.
k=s.index('var COOK_V5_DEGREE_FIELDS'); s=s[:k]+s[k:].replace("'Year / Status'","'Finish / Completion Year'")
once("values['Scholar ID']=o['Scholar ID'];values['Scholar Name']=cookV5ScholarName_(ss,o['Scholar ID']);","values['Scholar ID']=o['Scholar ID'];values['Public Display Approved']=true;")
once("values['Study Date Evidence / Notes']=evidence","values['Evidence']=evidence")
services='SpreadsheetApp,DriveApp,UrlFetchApp,CacheService,Logger,Drive,DocumentApp,ScriptApp,MailApp,PropertiesService,LockService,ContentService,Utilities'
(O/'cook.js').write_text('// Generated from apps-script/ by scripts/supabase/cook_admin_build.py. Edit the originals, not this file.\n/* eslint-disable */\nexport function makeCook({ '+services.replace(',',', ')+' }, who) {\nvar module;\n'+s+over+'}\n')
ca='const CA = `'+(R/'scripts/supabase-root-ca.crt').read_text().strip()+'\n`;'
(O/'index.ts').write_text((H/'index.head.ts').read_text()+ca+'\n\n'+(H/'index.tail.ts').read_text())
for f in ('google.js','store.js','auth.js'): (O/f).write_text((H/f).read_text())
print('Ready to deploy from',O)
