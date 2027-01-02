"""Turn the visit counter on:  python3 tools/counter-on.py <goatcounter-account-name>
Sets the code in lock.mjs and changes the sentences that said the site had no counter. Then rebuild with lock.mjs."""
import re, sys, datetime, pathlib
code = sys.argv[1].strip().lower(); assert re.fullmatch(r'[a-z0-9-]{2,50}', code), 'that does not look like an account name'
root = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else pathlib.Path(__file__).resolve().parent.parent
d = datetime.date.today(); day = f"{d.day} {d:%B %Y}"
LINK = '<a href="https://www.goatcounter.com/help/privacy">GoatCounter</a>'.replace('/help/privacy', '/privacy')
edits = {
 'tools/lock.mjs': [("const COUNTER = '';", f"const COUNTER = '{code}';")],
 'src/project-design.html': [
  ('The project collects no data from the people who use the site.', f'The project keeps no record of who uses the site. Since {day} it has counted visits without names or cookies (see “Privacy and access” under the website’s section).'),
  ('The site records no traffic, so costs of use are given for one use at a time.', f'Visits were not counted before {day}, so costs of use are given for one use at a time.'),
  ('The site runs no analytics, and its landing image', 'Visits are counted without names or cookies, and its landing image'),
  ('The site sets no tracking cookies and runs no analytics.', f'The site sets no tracking cookies. Since {day} it has counted visits with {LINK}, a small service run from Ireland with servers in Finland and Germany. It records which page was opened, the site the visitor came from, and totals for country, browser, operating system and screen width. It also counts how often a game or the question tool is opened and a film is started. GoatCounter says it uses the IP address and browser details to recognise repeat visits, holds them in memory for up to eight hours and does not save them. The counter does not run inside the games or the question tool, and it skips browsers that send a Global Privacy Control or Do Not Track signal.'),
 ],
 'src/how-made.html': [('  <section aria-labelledby="h-acc">', f'''  <section aria-labelledby="h-vis">
    <h2 id="h-vis">Counting visits</h2>
    <p>Since {day} the site has counted visits with {LINK}. The author sees how often each page, game and film is opened, which sites visitors come from, and totals for country, browser, operating system and screen width. No names or cookies are used, and the counter does not run inside the games or the question tool. Browsers that send a Global Privacy Control or Do Not Track signal are not counted. <a href="project-design.html#site">Project Design</a> has the details.</p>
  </section>

  <section aria-labelledby="h-acc">''')],
}
new = {}
for f, L in edits.items():
    s = (root / f).read_text()
    for a, b in L:
        assert s.count(a) == 1, (f, s.count(a), a)
        s = s.replace(a, b)
    if f.endswith('project-design.html'):
        i = s.index('</ul></details>', s.index('<b>30 December 2026.</b>')); s = s[:i] + f'<li><b>{day}.</b> A visit counter without names or cookies was added, and the privacy text was changed to describe it.</li>' + s[i:]
    new[f] = s
for f, s in new.items(): (root / f).write_text(s)
print('counter on for', code)
