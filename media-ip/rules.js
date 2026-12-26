/* The legal content of the workbench. Edit this file to update the law; app.js only draws it.
   Levels: 0 little concern, 1 unsettled law, 2 something to do or check, 3 serious risk. */
const CHECKED = '26 December 2026';
const LEVELS = ['Little concern', 'Unsettled', 'Check first', 'Serious risk'];
const PLACES = ['UK', 'EU', 'US'];

const cdpa = n => `https://www.legislation.gov.uk/ukpga/1988/48/section/${n}`;
const SRC = {
  s9: ['CDPA 1988 s.9', cdpa(9)], s16: ['CDPA s.16', cdpa(16)], s29A: ['CDPA s.29A', cdpa('29A')],
  s30: ['CDPA s.30', cdpa(30)], s30A: ['CDPA s.30A', cdpa('30A')], s32: ['CDPA s.32', cdpa(32)],
  ukreport: ['UK report on copyright and AI, March 2026', 'https://www.gov.uk/government/publications/report-and-impact-assessment-on-copyright-and-artificial-intelligence/report-on-copyright-and-artificial-intelligence'],
  getty: ['Getty v Stability AI, Court of Appeal (commentary)', 'https://www.twobirds.com/en/insights/2026/uk/getty-v-stability-ai-court-of-appeal-dismisses-secondary-copyright-infringement-appeal'],
  tma: ['Trade Marks Act 1994 s.10', 'https://www.legislation.gov.uk/ukpga/1994/26/section/10'],
  duaa: ['Data (Use and Access) Act 2025 s.138', 'https://www.legislation.gov.uk/ukpga/2025/18/section/138'],
  replicas: ['UK digital replicas update (news)', 'https://ppc.land/uk-to-consult-on-ai-replicas-of-performers-voices-and-faces/'],
  taskforce: ['UK labelling taskforce (commentary)', 'https://www.yeandel.co.uk/22-q3-2026-updates/autumn-report-no-taskforce.html'],
  infosoc: ['InfoSoc Directive 2001/29', 'https://eur-lex.europa.eu/eli/dir/2001/29/oj'],
  dsm: ['DSM Directive 2019/790', 'https://eur-lex.europa.eu/eli/dir/2019/790/oj'],
  pelham: ['Pelham II, C-590/23', 'https://ipcuria.eu/case?reference=C-590%2F23'],
  like: ['Like Company v Google, Opinion (press release)', 'https://curia.europa.eu/site/upload/docs/application/pdf/2026-11/cp260155en.pdf'],
  gemaO: ['GEMA v OpenAI (commentary)', 'https://www.osborneclarke.com/insights/gema-vs-openai-ai-memorisation-reproduction-relevant-copyright-law-and-tdm-exception-does'],
  gemaS: ['GEMA v Suno (commentary)', 'https://www.simmons-simmons.com/en/publications/cmszvaaz6003oug849s2sqawl/gema-v-suno-ai-key-eu-decision-on-ai-training-outputs-and-copyright'],
  aia50: ['AI Act Art. 50', 'https://artificialintelligenceact.eu/article/50/'],
  aia53: ['AI Act Art. 53', 'https://artificialintelligenceact.eu/article/53/'],
  guide50: ['Commission guidelines on Art. 50', 'https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ%3AC_202606005'],
  code: ['EU code on marking and labelling', 'https://digital-strategy.ec.europa.eu/en/news/commission-publishes-code-practice-marking-and-labelling-ai-generated-content'],
  omnibus: ['AI Omnibus (commentary)', 'https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act'],
  eutm: ['EU Trade Mark Regulation', 'https://eur-lex.europa.eu/eli/reg/2017/1001/oj'],
  gdpr: ['GDPR', 'https://eur-lex.europa.eu/eli/reg/2016/679/oj'],
  denmark: ['Danish bill on likeness (news)', 'https://www.biometricupdate.com/202610/denmark-moves-to-give-people-legal-control-over-deepfake-likenesses'],
  usco: ['US Copyright Office on AI', 'https://www.copyright.gov/ai/'],
  thaler: ['Thaler v Perlmutter', 'https://www.scotusblog.com/cases/case-files/thaler-v-perlmutter'],
  s107: ['17 USC 107, fair use', 'https://www.law.cornell.edu/uscode/text/17/107'],
  lanham: ['15 USC 1125', 'https://www.law.cornell.edu/uscode/text/15/1125']
};

const OPTIONS = {
  medium: [['image', 'An image'], ['text', 'Text or a script'], ['music', 'Music or a song'], ['voice', 'Speech or a voice clip'], ['video', 'Video or animation']],
  human: [['prompt', 'I wrote a prompt and kept the result'], ['iter', 'I prompted many times and chose the best'], ['edited', 'I reworked the output substantially'], ['assisted', 'It is my own work and AI helped a little']],
  source: [['none', 'Only my own words'], ['own', 'My own images, text or recordings'], ['licensed', "Someone else's work, with permission"], ['others', "Someone else's work, without permission"]],
  person: [['none', 'No'], ['consent', 'Yes, and they agreed to this use'], ['noconsent', 'Yes, and they have not agreed']],
  real: [['no', 'No, it looks or sounds made'], ['yes', 'Yes, quite easily']],
  purpose: [['creative', 'Telling a story or being creative'], ['parody', 'Parody, caricature or pastiche'], ['review', 'Criticism, review or quotation'], ['inform', 'Informing or persuading people']],
  use: [['class', 'Coursework only'], ['social', 'My personal social media'], ['sale', 'Sold, licensed or made for a client'], ['ad', 'An advert or promotion'], ['news', 'Published on a matter of public interest']],
  review: [['no', 'No'], ['yes', 'Yes']],
  label: [['no', 'No'], ['meta', 'Only in hidden metadata'], ['yes', 'Yes, clearly and visibly']]
};

const f = (level, head, text, ...src) => ({ level, head, text, src });
const pro = a => ['sale', 'ad', 'news'].includes(a.use);

const ROWS = [
{ id: 'own', q: 'Is it protected, and who owns it?', deps: ['medium', 'human'],
  ask: 'If nobody owns a purely generated image, who gains from that and who loses?',
  UK(a) {
    const r = [];
    if (['prompt', 'iter'].includes(a.human)) r.push(f(1, 'Possibly protected, on contested ground', "The UK is unusual in protecting some computer-generated works that have no human author. Section 9(3) treats the person who made the necessary arrangements as the author, although it is unclear whether that is you or the tool's developer, and how the rule fits with the originality test. In March 2026 the government proposed removing it, subject to further evidence. It remains law for now.", 's9', 'ukreport'));
    else if (a.human === 'edited') r.push(f(1, 'Your reworking may be protected', "Copyright can cover the parts where you made free and creative choices. How much editing is enough depends on the facts, and the untouched AI material may sit under the disputed computer-generated works rule.", 's9'));
    else r.push(f(0, 'Probably yours in the usual way', 'Using AI as an aid does not remove copyright from work that expresses your own creative choices. The government report also kept the ordinary originality test for AI-assisted work.', 's9', 'ukreport'));
    if (['music', 'voice', 'video'].includes(a.medium)) r.push(f(1, 'The recording is a separate question', 'Sound recordings and films get their own copyright in the UK, which goes to the producer and does not rest on the same originality test. A generated track could have protection as a recording even where the composition is doubtful.', 's9'));
    return r;
  },
  EU(a) {
    if (a.human === 'prompt') return [f(2, 'Probably no copyright', "EU case law asks for the author's own intellectual creation, shown through free and creative choices (Infopaq and Painer are the usual starting points). A single prompt is unlikely to meet that, so others might be able to reuse the result. The AI Act does not deal with authorship at all.", 'infosoc')];
    if (a.human === 'iter') return [f(1, 'Selection might count, but it is unclear', 'Choosing among many outputs involves judgement, though whether it shapes the expression enough to make you an author has not been settled at EU level.', 'infosoc')];
    if (a.human === 'edited') return [f(1, 'Your own additions may be protected', 'Protection would follow the creative choices visible in the final work, leaving the generated parts in doubt.', 'infosoc')];
    return [f(0, 'Probably yours in the usual way', 'A tool can be part of making a work, as cameras are, so long as the creative choices are yours.', 'infosoc')];
  },
  US(a) {
    if (a.human === 'prompt') return [f(2, 'Not protected on current guidance', "The Copyright Office requires human authorship and says prompts alone do not normally supply it. In March 2026 the Supreme Court declined to hear Thaler v Perlmutter, which left in place a ruling that a machine can't be the author.", 'usco', 'thaler')];
    if (a.human === 'iter') return [f(1, 'Refused so far, and being tested', 'The Office has refused registration even after hundreds of prompts. Allen v Perlmutter challenges that approach, and no ruling turned up when this page was last checked.', 'usco')];
    if (a.human === 'edited') return [f(1, 'Human parts only', 'Your selection, arrangement and changes can be registered, while generated material has to be disclaimed where it is more than trivial.', 'usco')];
    return [f(0, 'Probably yours', 'The Office accepts that AI assistance does not by itself defeat protection for human expression.', 'usco')];
  } },

{ id: 'out', q: 'Does the result use someone else’s work?', deps: ['resemble', 'purpose', 'use'],
  ask: 'Should style be protected now that a tool can reproduce it in seconds, and what would that do to human artists?',
  UK(a) {
    const r = [];
    if (a.recog) {
      if (a.purpose === 'parody') r.push(f(1, 'A fair dealing defence is possible', "Section 30A allows fair dealing for caricature, parody or pastiche. Fairness still has to be shown, with attention to how much was taken and whether it competes with the original. UK courts don't have to follow the EU's 2026 pastiche ruling, though they may look at it.", 's30A'));
      else if (a.purpose === 'review') r.push(f(1, 'Quotation or review may cover it', 'Fair dealing for criticism, review or quotation needs a work already available to the public and normally a sufficient acknowledgement, and you should take no more than the purpose needs.', 's30'));
      else if (a.use === 'class') r.push(f(2, 'Coursework gives some room', 'Section 32 permits fair dealing to illustrate teaching, for a non-commercial purpose and with acknowledgement where practical. It would not travel with the work if you later posted or sold it.', 's32'));
      else r.push(f(3, 'Copying a substantial part', 'Infringement turns on whether a substantial part was taken, judged by quality more than quantity. Not knowing that the tool reproduced something is no defence to primary infringement, and characters can be protected as well as whole works.', 's16'));
    }
    if (a.style) r.push(f(1, 'Style itself is not protected', "Copyright covers expression and leaves ideas and styles free. The line gets harder to hold when the output repeats specific compositions or motifs, and suggesting that the artist was involved could raise passing off.", 's16'));
    if (a.brand) r.push(brand(a, 'tma', 'Commercial use of a sign in the course of trade can infringe a registered mark. Passing off may apply too, and many logos are also artistic works under copyright.'));
    return r.length ? r : [f(0, 'Nothing flagged', 'You have not identified any borrowed material. A generated result can still resemble an existing work without your noticing, so a reverse image or lyric search is worth the few minutes.', 's16')];
  },
  EU(a) {
    const r = [];
    if (a.recog) {
      if (a.purpose === 'parody') r.push(f(1, 'Pastiche now has an EU test', 'In Pelham II (April 2026) the Court of Justice said a pastiche evokes an existing work, differs from it perceptibly, and enters a recognisable artistic dialogue with it. Hidden imitation falls outside. Parody has its own test, from Deckmyn.', 'pelham', 'infosoc'));
      else if (a.purpose === 'review') r.push(f(1, 'Quotation may cover it', 'Quotation for purposes such as criticism or review is allowed where it follows fair practice and credits the source, with some variation between member states.', 'infosoc'));
      else if (a.use === 'class') r.push(f(2, 'Teaching use has limits', 'The DSM Directive allows digital teaching uses on the premises or in a secure online space, for a non-commercial purpose and with the source given. An open website falls outside.', 'dsm'));
      else r.push(f(3, 'Reproduction without permission', 'Taking a recognisable part can infringe if it carries the author’s own creativity. German courts have found against AI companies over song lyrics and music, in decisions that were still open to appeal.', 'infosoc', 'gemaO'));
    }
    if (a.style) r.push(f(1, 'Style itself is not protected', 'EU law also protects expression and leaves style free. The harder cases concern outputs that carry over recognisable elements of particular works.', 'infosoc'));
    if (a.brand) r.push(brand(a, 'eutm', 'Using a mark in the course of trade can infringe, with wider protection for marks that have a reputation.'));
    return r.length ? r : [f(0, 'Nothing flagged', 'You have not identified any borrowed material. Similarity can still arise without your knowing, since the tool may have learned from protected works.', 'infosoc')];
  },
  US(a) {
    const r = [];
    if (a.recog) {
      if (['parody', 'review'].includes(a.purpose) || a.use === 'class') r.push(f(1, 'Fair use is arguable', "Courts weigh four factors: purpose, the nature of the work, the amount taken, and the effect on the market. Commenting on the original helps, and since Warhol v Goldsmith (2023) a new look or meaning may not be enough by itself.", 's107'));
      else r.push(f(3, 'Substantial similarity', 'A recognisable work or character used without permission risks infringement. Fair use is argued case by case, and a use that substitutes for the original weakens it.', 's107'));
    }
    if (a.style) r.push(f(1, 'Style itself is not protected', 'Style falls on the unprotected side of the line between idea and expression, although the Copyright Office has discussed the market harm that imitation at scale might cause.', 'usco'));
    if (a.brand) r.push(brand(a, 'lanham', 'Use likely to confuse buyers, or to dilute a famous mark, can be unlawful. Expressive works get some leeway.'));
    return r.length ? r : [f(0, 'Nothing flagged', 'You have not identified any borrowed material, though an accidental match remains possible.', 's107')];
  } },

{ id: 'in', q: 'Were you allowed to feed that in?', deps: ['source', 'purpose', 'use'],
  ask: 'Is uploading a photograph to an AI tool closer to showing it to a friend, or to publishing a copy?',
  UK(a) { return input(a, "Uploading makes a copy. The UK's text and data mining exception covers non-commercial research with lawful access, and it was not written for prompting a commercial tool.", 'Coursework may fall under fair dealing for teaching, which is still a question of fairness and acknowledgement.', ['s29A', 's32']); },
  EU(a) { return input(a, 'Uploading is a reproduction. The mining exceptions in Articles 3 and 4 of the DSM Directive concern automated analysis, and rightsholders can opt out of Article 4. Whether they reach a user’s prompt is doubtful.', 'The teaching exception may help inside a secure course environment, although an outside AI service probably does not count as one.', ['dsm']); },
  US(a) { return input(a, 'Uploading makes a copy, so you would be relying on fair use.', 'An educational purpose counts in your favour under fair use without deciding the matter.', ['s107']); } },

{ id: 'train', q: 'Was the tool itself lawfully trained?', deps: ['medium'],
  ask: 'If a tool turns out to have been trained unlawfully, does the person using it carry any responsibility?',
  UK() { return [f(1, 'Still undecided', "On 10 December 2026 the Court of Appeal rejected Getty's appeal against Stability AI, holding that the downloaded model was not an infringing copy because it held no copies of the photographs. It did not decide whether training on photographs infringes. No UK exception covers commercial AI training, and the government has stepped back from the opt-out model it once preferred.", 'getty', 'ukreport')]; },
  EU(a) { return [f(1, 'Permitted within limits, and being litigated', "Article 4 of the DSM Directive allows mining unless rightsholders opt out, and the AI Act asks general-purpose model providers for a copyright policy and a public summary of training content. " + (a.medium === 'music' ? 'In July 2026 a Munich court found against Suno over songs in the GEMA repertoire, a ruling that was not yet final.' : 'A Munich court found in November 2025 that memorised lyrics in a model count as copies, and that ruling was under appeal.') + ' The first Court of Justice case on generative AI, Like Company v Google, had an Opinion in November 2026 and no judgment yet.', 'dsm', 'aia53', a.medium === 'music' ? 'gemaS' : 'gemaO', 'like')]; },
  US() { return [f(1, 'Fair use, argued case by case', 'Trial court rulings in 2025 pulled in different directions, separating training on lawfully obtained works from keeping pirated copies. Many cases are running or have settled, so look for recent decisions before citing any.', 'usco', 's107')]; } },

{ id: 'who', q: 'What about the person shown or heard?', deps: ['person', 'medium', 'use'],
  ask: 'Should your face and voice be property that you can license, or something nearer to a human right?',
  UK(a) {
    if (a.person === 'none') return [f(0, 'No real person involved', 'A wholly invented face could still resemble someone by chance, which is worth a second look before you publish.', 'replicas')];
    if (a.person === 'consent') return [consent('gdpr')];
    const r = [f(a.use === 'class' ? 1 : 3, 'No single right, but several routes', 'The UK has no general right in your own image or voice. People fall back on passing off (Irvine v Talksport, Fenty v Arcadia), data protection, misuse of private information and defamation. A promised consultation on digital replicas had still not opened in mid-December 2026.', 'replicas')];
    if (['image', 'video'].includes(a.medium)) r.push(f(2, 'A criminal limit', 'Creating a sexual or intimate image of an adult without consent has been an offence since 6 February 2026, even when it is never shared.', 'duaa'));
    return r;
  },
  EU(a) {
    if (a.person === 'none') return [f(0, 'No real person involved', 'Personality rights are not engaged by an invented person.', 'gdpr')];
    if (a.person === 'consent') return [consent('gdpr')];
    const r = [f(a.use === 'class' ? 2 : 3, 'National image rights and GDPR', 'Many member states protect a person’s image directly, Germany and France among them, and an identifiable face or voice is personal data. Denmark introduced a bill in October 2026 giving people control over imitations of their likeness, which had not been passed when last checked.', 'gdpr', 'denmark')];
    if (['image', 'video'].includes(a.medium)) r.push(f(2, 'A ban on certain tools', 'Since 2 December 2026 the AI Act has prohibited AI practices involving non-consensual intimate imagery.', 'omnibus'));
    return r;
  },
  US(a) {
    if (a.person === 'none') return [f(0, 'No real person involved', 'The right of publicity protects identifiable people.', 'lanham')];
    if (a.person === 'consent') return [consent('lanham')];
    return [f(['class', 'social'].includes(a.use) ? 2 : 3, 'Right of publicity, state by state', "Many states let people control commercial use of their identity, and Tennessee's ELVIS Act (2024) names voice expressly. Free speech protection for news, satire and art cuts the other way.", 'lanham')];
  } },

{ id: 'tag', q: 'Do you have to say it is AI?', deps: ['medium', 'real', 'purpose', 'use', 'review', 'label'],
  ask: 'Does an AI label tell the audience something useful, or does it mostly shift responsibility onto them?',
  UK(a) {
    if (a.use === 'class') return [f(2, 'Follow your module’s rules', 'No general UK law requires a label, though university rules on academic integrity usually require you to declare AI use.', 'ukreport')];
    if (['ad', 'news', 'sale'].includes(a.use) && a.real === 'yes' && a.label !== 'yes') return [f(2, 'No label law, but it must not mislead', 'There is no general duty to label AI content. Consumer law and the advertising codes still forbid misleading people, and an undisclosed realistic fake could do that.', 'ukreport', 'taskforce')];
    return [f(0, 'No general duty', 'The UK has no general labelling law. The government promised a taskforce on labelling, whose autumn 2026 report had not appeared when last checked. Platforms often set their own rules.', 'taskforce', 'ukreport')];
  },
  EU(a) {
    const deepfake = a.medium !== 'text' && a.real === 'yes', reach = ' The Act can reach people outside the EU when the output is used there.';
    if (deepfake && !pro(a)) return [f(0, 'Probably outside the Act', 'The disclosure duty falls on people using AI professionally, so coursework or a personal post is probably outside. Platform rules may still require a label, and so may the tool’s own terms.', 'aia50', 'guide50')];
    if (deepfake) {
      if (a.label === 'yes') return [f(0, 'The duty looks met', 'A deepfake has to be disclosed clearly, at the latest when someone first sees or hears it. Yours appears to be, though the wording and placement are worth checking against the voluntary EU code.' + reach, 'aia50', 'code')];
      if (['creative', 'parody'].includes(a.purpose) && a.use === 'sale') return [f(2, 'Lighter disclosure is still disclosure', 'Evidently artistic, satirical or fictional work can disclose in a way that does not spoil it, for example in accompanying material. The Commission reads this narrowly.' + reach, 'aia50', 'guide50')];
      return [f(3, 'Visible disclosure required', 'Since 2 August 2026, realistic AI images, audio or video resembling real people, places or events must be disclosed.' + (a.label === 'meta' ? ' Hidden metadata does not do this, as the audience has to be told.' : '') + ' The Commission’s guidelines say purely informative or commercial deepfakes do not get the lighter artistic treatment.' + reach, 'aia50', 'guide50')];
    }
    if (a.medium === 'text' && a.use === 'news') {
      if (a.review === 'yes') return [f(0, 'The editorial exception may apply', 'Public-interest text needs no label where a person has reviewed it and someone holds editorial responsibility. Substantial AI changes made after the review would undo that.', 'aia50', 'guide50')];
      if (a.label === 'yes') return [f(0, 'The duty looks met', 'You have disclosed AI-generated text published to inform the public.' + reach, 'aia50')];
      return [f(3, 'Disclosure required', 'AI-generated text published to inform the public on matters of public interest must be disclosed, unless a person has reviewed it and someone takes editorial responsibility.' + reach, 'aia50', 'guide50')];
    }
    return [f(0, 'No duty on you', "The visible label duty covers deepfakes and public-interest text. The company behind the tool has a separate duty to build in machine-readable marking, and the extra time given to older systems ended on 2 December 2026.", 'aia50', 'omnibus')];
  },
  US(a) {
    if (pro(a) && a.real === 'yes' && a.label !== 'yes') return [f(2, 'No federal rule, watch the states', 'There is no general federal label duty. Some states regulate particular uses, such as political deepfakes, and deceptive advertising is unlawful with or without AI.', 'usco')];
    return [f(0, 'No general federal duty', 'State laws cover particular situations, and platforms set their own policies.', 'usco')];
  } }
];

function brand(a, src, text) {
  if (a.use === 'class') return f(0, 'Brand use in class is low risk', 'Trade mark law is mostly concerned with commercial use, so this would matter more if the work left the classroom.', src);
  return a.use === 'social' ? f(2, 'Brand use depends on context', text + ' A personal post is less exposed, unless it promotes something.', src) : f(3, 'Brand used commercially', text, src);
}
function consent(src) { return f(2, 'Get the agreement in writing', 'Consent should cover this particular use, including AI alteration, where the work appears, how long for, and whether it can be withdrawn.', src); }
function input(a, risk, classText, src) {
  if (a.source === 'none') return [f(0, 'Nothing uploaded', 'Your own words raise little difficulty, unless they include long passages of somebody else’s text.', ...src)];
  if (a.source === 'own') return [f(0, 'Your own material', 'You can use your own work, though the tool’s terms may let the company reuse it or train on it, so read them before uploading anything unpublished.', ...src)];
  if (a.source === 'licensed') return [f(2, 'Read what the permission covers', 'A licence to use a work may say nothing about AI, or exclude it. Many stock libraries and Creative Commons licences carry conditions that matter here.', ...src)];
  if (['parody', 'review'].includes(a.purpose) && a.use !== 'class') return [f(1, 'Tied to what you make with it', risk + ' If the finished work qualifies as parody, pastiche or quotation, the copying needed to make it may be covered too, though how that applies to an upload to an AI service is untested.', ...src)];
  return a.use === 'class' ? [f(1, 'Teaching may help a little', risk + ' ' + classText, ...src)] : [f(3, 'Copying without permission', risk, ...src)];
}

const CASES = [
  ['Fan poster on a T-shirt', { medium: 'image', human: 'prompt', source: 'none', recog: true, brand: true, person: 'none', real: 'no', purpose: 'creative', use: 'sale', label: 'no', prompt: 'A film poster of a famous cartoon mouse in the style of Banksy, with the studio logo' , style: true }],
  ['Cloned singer in an advert', { medium: 'voice', human: 'iter', source: 'others', person: 'noconsent', real: 'yes', purpose: 'inform', use: 'ad', label: 'meta', prompt: 'Read this advert in the voice of a well-known singer, using the attached interview clip' }],
  ['Local news written by AI', { medium: 'text', human: 'prompt', source: 'others', person: 'none', real: 'no', purpose: 'inform', use: 'news', review: 'no', label: 'no', prompt: 'Rewrite this article from another paper as our own report on the council election' }],
  ['Track built on a sample', { medium: 'music', human: 'edited', source: 'others', recog: true, person: 'none', real: 'no', purpose: 'parody', use: 'social', label: 'yes', prompt: 'Turn this two-second drum loop into a new track that plays with the original' }],
  ['Documentary reconstruction', { medium: 'video', human: 'edited', source: 'licensed', person: 'consent', real: 'yes', purpose: 'creative', use: 'sale', label: 'no', prompt: 'Reconstruct the 1984 interview from these stills, with the speaker’s agreement' }],
  ['Seminar illustration', { medium: 'image', human: 'iter', source: 'none', style: true, person: 'none', real: 'no', purpose: 'creative', use: 'class', label: 'yes', prompt: 'A rainy street in the style of Edward Hopper' }]
];

const CUES = [
  [/\b(in|using) the style of\b|\bby the artist\b|-inspired\b/i, 'style', true, 'The wording points to a named style.'],
  [/\bin the voice of\b|\bsound(s|ing)? like\b|\b(clone|deepfake)\b|\blooks? like (the )?(actor|singer|president|prime minister)\b/i, 'person', 'noconsent', 'The wording suggests a real person’s voice or likeness.'],
  [/\b(logo|brand|trade ?mark)\b/i, 'brand', true, 'The wording mentions a brand or logo.'],
  [/\b(lyrics (to|from|of)|sample[ds]? from|famous (cartoon|character|film|song)|character from|remake|cover of)\b/i, 'recog', true, 'The wording points to an existing work or character.'],
  [/\b(rewrite|remix|based on|turn) (this|the attached|these)\b|\battached\b/i, 'source', 'others', 'The wording suggests you fed in existing material, perhaps someone else’s.']
];

const MOVING = [
  ['UK computer-generated works', 'The government proposed removing section 9(3) in March 2026, subject to further evidence.', 'ukreport'],
  ['UK digital replicas', 'A minister said on 17 December 2026 that a consultation would open shortly, having first been promised for the summer.', 'replicas'],
  ['Getty v Stability AI', 'The Court of Appeal ruled on 10 December 2026. It was not yet known whether Getty would try the Supreme Court.', 'getty'],
  ['Like Company v Google', 'The Advocate General’s Opinion of 3 November 2026 is not binding, and the Court’s judgment is awaited.', 'like'],
  ['GEMA v OpenAI and GEMA v Suno', 'Both Munich rulings favoured the collecting society, and neither was reported as final.', 'gemaS'],
  ['Danish likeness bill', 'Introduced on 8 October 2026 and in committee when last checked.', 'denmark']
];
