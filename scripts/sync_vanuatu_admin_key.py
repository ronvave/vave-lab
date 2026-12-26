#!/usr/bin/env python3
"""Tell Supabase which password signs in to the Vanuatu Admin.

Runs only inside refresh-vanuatu-master-file.yml. The password comes from the
repository secret and is never printed; Supabase stores a salted hash of it.
Prints "changed" or "unchanged".
"""
import json, os, sys, time, urllib.request

URL = "https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/vanuatu-admin"
password = os.environ.get("OWNER_PASSWORD", "")
if not password:
    sys.exit("VAVELAB_VANUATU_PASSCODE is missing")
if len(password) < 12:
    print("::warning::The Vanuatu owner password is shorter than 12 characters. A longer one is safer.")
ask = urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=vanuatu-admin-key",
                             headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
token = json.load(urllib.request.urlopen(ask, timeout=30))["value"]
send = urllib.request.Request(URL, method="POST", data=json.dumps({"action": "setOwnerPassword", "password": password}).encode(),
                              headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
result = json.load(urllib.request.urlopen(send, timeout=60))
if result.get("status") != "ok":
    sys.exit("Supabase refused the update: " + str(result.get("status")))
print("changed" if result.get("changed") else "unchanged")

# Prove the password now opens saving and the Find postgraduate queue, as the Admin page does.
def check(url, body):
    body.update(secret=password, clientTs=int(time.time() * 1000))
    ask = urllib.request.Request(url, method="POST", data=json.dumps(body).encode(), headers={"Content-Type": "text/plain;charset=utf-8"})
    return json.load(urllib.request.urlopen(ask, timeout=60))


state = check(URL, {"method": "getVanuatuAdminState"})
print("Admin connection:", "ok, role " + state["result"]["role"] + ", saving " + ("off" if state["result"].get("writeEnabled") is False else "on") if state.get("ok") else "refused")
queue = check(URL.replace("vanuatu-admin", "pasifika-postgrads-review"), {"country": "VUT", "request": {"action": "list"}})
print("Find postgraduate queue:", queue.get("status"))
if not state.get("ok") or queue.get("status") != "ok":
    sys.exit(1)
