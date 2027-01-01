# Kraamapp

A simple, free web app for logging a newborn's care: feedings, diapers, temperature, weight, length and notes, plus pumping for the mother. It is made for the first weeks at home, works great on a phone and can be installed on your home screen like a normal app.

**Live app:** https://kraamapp.nl

The app itself is in Dutch.

## Features

- **Quick entry** for breastfeeding (with a timer and left/right side), bottle, wet and dirty diapers, temperature, weight, length and notes
- **Sleep** with a start/stop timer (or entered afterwards), shown on the Today screen, in the daily overview and as a chart of hours per day
- **Spitting up** with how much, and a warning when the baby spat up forcefully several times in a day
- **Medicines** for a baby or the mother, with dose and an optional minimum interval: the app shows when the next dose is allowed and asks for confirmation if you log one too early
- **Pumping (kolven)** logged for the mother per side (left/right), separate from the babies, with left and right shown apart in the totals and the chart on the Moeder tab, and an optional timer (one tap on "Timer starten" in the pumping form)
- **Optional parts** (off by default, under Instellingen → Onderdelen): reminders, sleep prediction with rhythm
- **Reminders**: your own reminders (e.g. pumping or a medicine), once or repeating, for everyone sharing the log or only for you; optionally a reminder when the next medicine dose is allowed
- **Sleep prediction**: when the baby will probably be tired again, based on the wake window for the (corrected) age and on the baby's own logged sleep
- **Temperature chart**: appears by itself on Vandaag (for the mother on Moeder) when a reading in the last 2 days was too high or too low, or when you suddenly measure much more often (at least 3 times in 24 hours and twice as often as the week before; not in the first 10 days of life). It needs two readings and disappears again after 2 days of normal readings
- **Temperature of all babies** under Grafieken (Tijdlijn): one timeline with a line per baby (1 week, 1 month, 3 months or everything) and a list of when each baby had a raised temperature, so you can see whether they had it one after the other
- **Weight below birth weight**: a chart on Vandaag from birth until the baby is back at birth weight; then it disappears
- **Timeline chart**: at the top of Grafieken, one horizontal bar per day for the last 7 days with sleep and feedings, and wet and dirty diapers below it; tap a day for its counts
- **Trend line**: a smooth dotted line in the daily bar charts that follows the data and gives outliers less weight, with a short conclusion in words (rising, falling, about the same). It uses full days only (not today, not the first day) and needs at least 5 days
- **Rhythm (Ritme)**: a 7-day pattern of sleep and feedings, daytime vs. night sleep, and a day plan (feed – awake – sleep) from your chosen start of day to bedtime, compared with what really happened
- **Mother's recovery**: temperature, pain (0–10), blood loss and mood, with alerts for fever, heavy blood loss and feeling low
- **Milk stock**: pumped milk in the fridge, freezer or freezer compartment, oldest first, with the shelf life from the Voedingscentrum (fridge 3 days, freezer 6 months, freezer compartment 2 weeks, thawed 24 hours); give a portion straight from the bottle form, thaw it or throw it away
- **Vitamins**: tick off vitamin D and K each day, with a reminder in the evening
- **Handover**: a summary of everything since a chosen moment (e.g. since your own last entry), to share with your partner via WhatsApp or similar
- **Charts** of feedings, breast minutes, bottle ml and diapers per day (7, 14 or 30 days)
- **One baby in front**: in a chart with a line per baby, tap a dot or a name in the legend and the other babies fade; tap it again to show them all equally
- **Zoom in on any chart**: pinch with two fingers or double-tap a spot, then drag with one finger (up to 40 times, 10 times for bars). The axes stay in place and get finer labels; **Hele grafiek** or another double-tap shows the whole chart again. While zoomed in, dragging the chart doesn't switch babies
- **Bottle calculator**: in the bottle form, **Hoeveel per fles?** works out the ml per bottle from the last weight, the ml per kilo you agreed with your maternity nurse and the number of feedings per day. The app never suggests an ml per kilo itself; what you enter is kept per baby and shared through the log
- **Next feeding** estimate, based on the last feeding and the interval you set
- **Notifications** on the device when the next feeding is due and when vitamins haven't been ticked off by 19:00 (only in the installed app; no server, so they arrive while the app is open or still running in the background)
- **Printable overview** of the last days, with charts and growth curves, to save as PDF for the maternity nurse, midwife or consultatiebureau
- **Today overview** with feedings, diapers and sleep; every button shows when it was last used, and tapping a total opens its chart
- **Adapts to what you log**: in the first 6 weeks the main buttons are fixed; for an older baby, buttons not used for 7 days move to **Meer** and return once you log them again. Anything you log on at least 3 of the last 7 days, such as a medicine, gets its own button (per baby). Totals and the next feeding disappear when you no longer log them regularly (in the first 6 weeks, feedings, diapers and temperature alerts always stay)
- **Mother tab (Moeder)** with everything about the mother: pumping (timer and chart), recovery, medicines, milk stock, her reminders, a list of her entries, and her own handover and printable overview. None of it shows on the other tabs, except the **Kolven** button on Vandaag; a dot on the tab means there is something to look at, such as a fever (people with read-only access don't see the mother's entries anywhere in the app; they are still in the Google Sheet)
- **Diaper check** for the first 6 weeks: wet and dirty diapers per day of life compared with a cautious minimum, with an alert when a day stayed below it
- **Timeline** of everything that was logged, with a filter per type, and a **daily overview** per day of life
- **Growth charts** for weight and length, compared with the Dutch average (TNO), with SD scores and percentiles, including separate curves for premature babies (25–36 weeks)
- **Alerts** for temperature, time since last feeding and weight loss after birth (thresholds adjustable in settings)
- **Multiple babies** (e.g. twins) in one log; tap a name at the top or swipe left/right on Vandaag, Tijdlijn and Groei to switch
- **Share one log** with a partner or maternity nurse; every entry shows who logged it. **Gedeeld logboek openen** opens Google's file picker, searching for "Kraamapp" and for "Kraamhulp", the previous name of the app; the link you were sent shows only that file. You only need this once per account: after logging in again the last log opens by itself, and other logs you opened before are listed as buttons. After sharing, **Link sturen** sends the link with WhatsApp or similar, because Google's sharing email is plain text and the link in it can't be tapped
- **Works offline**: entries are saved on the device and sent to Google Sheets automatically when there is a connection again
- **Installable web app** with its own home screen icon; it opens offline and updates itself
- **Night mode**: only red light on black, with big buttons; on demand (🌙 at the top) or automatically between 22:00 and 7:00
- **Shortcuts on the app icon** (Android): long-press the icon for Borst links, Borst rechts or Demo; phones that show more than three also list Plasluier and Fles (Chrome on Android [shows three](https://web.dev/articles/app-shortcuts))
- **Milestones**: first bath, umbilical cord off, first smile and your own; "back on birth weight" and ages are detected automatically
- **First foods and allergens (Hapjes)**: what the baby ate, when, whether they liked it and any reaction, with an overview per food and per allergen on the **Groei** tab, see [First foods](#first-foods)
- **Vaccinations** (optional, off by default): the Dutch national schedule per baby on the **Groei** tab, to tick off with a date
- **Weigh before and after breastfeeding** (off by default, **Instellingen → Onderdelen**): start from the breastfeeding form, weigh again within three hours, and the difference in grams is shown as roughly the ml your baby drank, with a 24-hour total. These weights include clothes and nappy, so they are stored as type `weging` and never reach the growth charts.
- **Read a thermometer, scale or blood pressure monitor with the camera**: the 📷 button in the temperature, weight and blood pressure forms reads the display and fills in the value; you compare it with the picture and save it yourself. It runs entirely on the device (`aflezen.js` and two small networks, `aflezen.bin` and `aflezen-druk.bin`, about 380 KB together), which is downloaded when the app is installed (or the first time you use it in the browser) and kept on the device, so it also works offline. Pictures are never sent or saved
- Light, dark or automatic theme
- **Pregnant mode (Zwanger)**: use the app before the birth, see [Before the birth](#before-the-birth)
- **Demo without signing in**: a tile below the sign-in button (or `?demo` in the address) opens the app with made-up data of three babies of different ages (5 weeks, 10 weeks and almost 6 months), which shows how unused buttons move to **Meer**. Each has at least 30 days of entries. The list in the demo bar switches to another family: pregnant with one baby, twins or triplets, or one baby, twins or triplets of 5 weeks (also `?demo=zwanger1` to `zwanger3` and `?demo=baby1` to `baby3`). That choice is remembered on the device (`kh.demo`); nothing else is saved, nothing is sent, and a real log on the same device is left alone. The data is calculated by `demo.js`, which is only downloaded when someone opens the demo and is not cached on the device. With **Oefen de bevalling** (or `?demo=oefenen`) you first choose one baby, twins or triplets and then walk through the birth step by step, tapping the real buttons while time jumps ahead, to get used to the screens beforehand

## How your data is stored

There is no database, and your log never passes through a server of ours. Everything is saved in a Google Sheet in **your own Google Drive**, and the app talks to Google directly from your browser. It only requests the `drive.file` permission, so it can only access the spreadsheet it created or that you pick. See the [privacy policy](privacy.html) and [terms](terms.html).

On your device the app keeps your display name, the link to your log, the selected baby, your theme choice, a short-lived login token and a copy of your log, so it works without internet. Entries made offline wait on the device until they can be sent. Signing out removes the copy.

## Using the app

1. Open the link and sign in with Google.
2. Let the app create a new log, or pick an existing one.
3. Add a baby in **Instellingen** (Settings). Fill in the date of birth, birth weight, birth length and sex to get the growth charts. For a premature baby, also choose the gestational age at birth.
4. Start logging from the **Vandaag** (Today) screen.
5. To collaborate, share the spreadsheet in Google Drive with the other person. They open the app, sign in and choose the shared log.

### Install on your phone

- **iPhone (Safari):** tap **Share → Add to Home Screen**.
- **Android (Chrome):** tap **⋮ → Install app** (or **Add to Home screen**).

The installed app opens fullscreen. After installing on iPhone you need to sign in once more inside the app.

### Signing in

Google gives web apps without a server a login that lasts one hour. To keep you signed in, Kraamapp uses a small sign-in server (`inlogserver/`, a single PHP file). It holds the client secret. Google's refresh token is kept on your device, encrypted so that only the sign-in server can use it; the server itself stores nothing. You stay signed in until you sign out, revoke access, or don't use the app for about six months.

If the sign-in server is missing or down, the app falls back to Google's one-hour login: it reconnects automatically when possible, and otherwise one tap on **Opnieuw verbinden** is enough.

### Vitamins

The **Vandaag** screen shows a card to tick off vitamins for the selected baby, following the Dutch advice:

- **Vitamin D:** 10 micrograms a day from day 8 ([Voedingscentrum](https://webshop.voedingscentrum.nl/wp-content/uploads/2018/09/Vitamine-D_2026.pdf)).
- **Vitamin K:** 150 micrograms a day from day 8 up to 12 weeks for (partly) breastfed babies ([letter to parliament, 10 December 2025](https://zoek.officielebekendmakingen.nl/dossier/kst-32279-269.pdf)).

Each one can be hidden under **Instellingen → Onderdelen**, for example vitamin K for formula-fed babies. After 19:00 the app shows a reminder for vitamins that haven't been ticked off yet.

### Vaccinations

Turn this on under **Instellingen → Onderdelen**. The **Groei** tab then gets a **Vaccinaties** list with the Dutch national immunisation programme (Rijksvaccinatieprogramma) up to 3 years, with dates calculated from the date of birth. What was actually given can be adjusted when ticking off, and other vaccinations can be added. **Vandaag** shows at most one small line, from two weeks before a vaccination is usually offered; it can be dismissed. There are no notifications or warnings when nothing is ticked off.

The schedule is `vacMomenten()` in `index.html`, checked on 26 December 2026 against the [RIVM schedule per year of birth](https://rijksvaccinatieprogramma.nl/vaccinatieschema-per-geboortejaar) for children born from 1 January 2024. For older children the app links to RIVM instead. The RSV injection applies to babies born from 1 April 2025 and depends on the month of birth ([RIVM](https://rijksvaccinatieprogramma.nl/professionals/richtlijnen/uitvoering/addendum-rsv-immunisatie-babys)). The extra DKTP-Hib-HepB at 6–9 weeks is included for babies born before 37 weeks and mentioned as a possibility for others ([RIVM](https://rijksvaccinatieprogramma.nl/professionals/richtlijnen/uitvoering/7-tijdstip-van-vaccinaties)). When the schedule changes, update the function, `VAC_CHECK` and this section.

### First foods

From 4 months the app offers **Hapje**: a button on **Vandaag** until 8 months, and after that for as long as you use it (otherwise under **Meer**). Enter one or more foods separated by commas. Nine common allergens are recognised from the name (`herkenAllergenen()` in `index.html`) and can be switched by hand; together with the reaction they are folded away in the form, so what, when and how the baby liked it come first. A reaction can be added later by tapping the entry. **Groei → Hapjes** shows which foods were tried, how often and when, with the allergens and the advice in one folded card below.

When a reaction is entered, the app says when to call 112 or the GP ([Thuisarts](https://www.thuisarts.nl/allergie/mijn-kind-heeft-voor-eerst-ernstige-allergische-reactie)), and it reminds you of an earlier reaction when you log the same food or allergen again. It never says that a baby is allergic. The advice about peanut and egg comes from the [Voedingscentrum](https://www.voedingscentrum.nl/nl/zwanger-en-kind/eerste-hapjes/allergie-of-voedselintolerantie-bij-mijn-kindje.aspx), and about honey from [what not to give a baby](https://www.voedingscentrum.nl/nl/zwanger-en-kind/eerste-hapjes/wat-kun-je-beter-niet-geven-aan-je-kindje-.aspx). Checked on 28 December 2026.

### Before the birth

In a log without a baby, tap **Nog zwanger** and enter the due date. The app then shows one screen instead of the tabs, until the birth. For twins and triplets the same form asks whether they share a placenta (own, shared or not known yet); it can be changed later with **Wijzigen**. The sex of each baby can be filled in there too; read-only users do not see it, and it is carried over to the birth form. In a log that already has a child, use **Instellingen → Babyprofiel → 🤰 Zwanger**: a **🤰 Zwanger** button then appears next to the child's name at the top, and the normal app keeps working for that child. The screen shows:

- **Week slider**: a bar with the three trimesters (from week 0, 13 and 28). Drag it to see how big the baby was or will be, compared with a fruit. The comparison is playful, not a reference; lengths are for a single baby and are left out for multiples from 28 weeks. The bar ends at the average week of birth: 40, or 37, 34 and 31 for twins, triplets and quadruplets.
- **Per trimester** (with separate texts and planning for twins, triplets and quadruplets; for twins also by placenta): what happens with the baby, and what is planned (scans, tests, vaccinations, maternity care, leave) with dates calculated from the due date. There is nothing to tick off. Read-only users see only the baby part. Sources, checked on 27 December 2026: [Zwanger!](https://www.pns.nl/sites/default/files/2026-05/Zwanger%21_1.pdf) and [NIPT and scans](https://www.pns.nl/sites/default/files/2026-08/Folder-De-NIPT%2C-13-wekenecho-en-20-wekenecho.pdf) (RIVM), [vaccinations](https://www.rivm.nl/zwangerschap-en-infectieziekten/vaccinaties-tijdens-zwangerschap) (RIVM), [checklist](https://cms.deverloskundige.nl/sites/default/files/content/media/document/praktische-regelzaken-checklist.pdf) (KNOV), [leave for multiples](https://www.uwv.nl/particulieren/zwanger-adoptie-pleegzorg/zwanger-met-werkgever/ik-ben-zwanger-en-heb-een-werkgever/detail/zwanger-van-tweeling-of-meerling) (UWV), [work during a multiple pregnancy](https://nvab-online.nl/app/uploads/2025/03/24025-NVAB_Richtlijn-Zwangerschap-Postpartumperiode-en-Werk_A4_FC_DEF.pdf) (NVAB guideline, table 3C), [trimesters](https://www.oudersvannu.nl/zwanger/zwangerschap/zwangerschapstrimesters), multiples: [St. Antonius](https://www.antoniusziekenhuis.nl/geboortezorg/aandoeningen/zwanger-van-twee-andere-meerling/pdf_download), care paths for twins with [their own](https://www.ysl.nl/fileadmin/ijsselland/bestanden-specialismen-en-behandelingen/geboortecentrum/geboortecentrum_2022/Basis_zorgpad_tweeling_met_twee_placenta_s.pdf) or a [shared](https://www.ysl.nl/fileadmin/ijsselland/bestanden-specialismen-en-behandelingen/geboortecentrum/geboortecentrum_2022/Basis_zorgpad_tweeling_met_een_placenta.pdf) placenta, timing of birth for [dichorionic](https://richtlijnendatabase.nl/richtlijn/meerlingzwangerschap/optimale_termijn_bevalling_dichoriale_tweelingen.html) and [monochorionic](https://richtlijnendatabase.nl/richtlijn/meerlingzwangerschap/optimale_termijn_bevalling_monochoriale_tweelingen.html) twins (NVOG), [signs of TTS](https://www.oudersvannu.nl/zwanger/complicaties/alles-over-het-tweeling-transfusie-syndroom-tts), [development of the baby](https://www.publichealth.hscni.net/sites/default/files/2019-03/pregnancy%20book%20chapter%203%20pages%2023-27%20march%202019.pdf).
- **Tip or fact of the day** (`ZW_DAGELIJKS`): something that fits the week, a fact or a tip, with its own texts for multiples. Nothing comes back within two weeks. Which one it is follows from the day of the pregnancy, so every phone shows the same. Read-only users get only facts about the baby, without the tips. On the few days without a fresh text there is no card. Not shown during labour. A tip is only included if research shows that it makes a difference in those weeks, and it says what; general advice from an institute is not enough. Every text has a source key, which a test checks. Checked on 1 January 2027. Facts: `medline` [MedlinePlus](https://medlineplus.gov/ency/article/002398.htm), `nhsinform` [NHS inform](https://www.nhsinform.scot/ready-steady-baby/pregnancy/your-baby-s-development/how-your-baby-develops-week-to-week), `pregnancybook-3` [The Pregnancy Book](https://www.publichealth.hscni.net/sites/default/files/2019-03/pregnancy%20book%20chapter%203%20pages%2023-27%20march%202019.pdf), `msd` [MSD Manual](https://www.msdmanuals.com/professional/gynecology-and-obstetrics/approach-to-the-pregnant-woman-and-prenatal-care/physiology-of-pregnancy), `chop` [CHOP](https://www.chop.edu/pages/newborn-senses), `cleveland-botten` [bones](https://health.clevelandclinic.org/how-many-bones-does-a-baby-have), `cleveland-poep` [first stool](https://my.clevelandclinic.org/health/body/24102-meconium), `devries` [first movements](https://www.baillement.com/fetal-behaviour.html), `khambalia` [due date, 18,708 births](https://core.ac.uk/download/41240454.pdf), `mampe` [crying](https://www.mpg.de/591229/babies-with-an-accent), `moon` [language](https://www.washington.edu/news/?p=21287), `kisilevsky` [mother's voice](https://pubmed.ncbi.nlm.nih.gov/22213896/), `ustun` [carrot and kale](https://dur.ac.uk/research/current/research-news/fetuses-react-to-taste-and-smell-in-the-womb/), `castiello` [twins](https://pmc.ncbi.nlm.nih.gov/articles/PMC2951360/). Tips: `foliumzuur` [Cochrane, 7,391 women](https://www.cochrane.org/CD007950/PREG_folic-acid-supplementation-prevention-neural-tube-defects), `toxoplasmose` [Cook 2000](https://www.bmj.com/content/321/7254/142.full) (found no link with cats or litter trays), `zoethout` [Räikkönen 2017](https://www.helsinki.fi/en/news/healthier-world/new-study-confirms-pregnant-women-should-avoid-liquorice), `cafeine` [Chen 2014](https://link.springer.com/article/10.1186/s12916-014-0174-6), `bewegen` [Davenport 2018](https://www.ualberta.ca/en/folio/2018/10/exercising-during-pregnancy-cuts-odds-of-complications-by-a-quarter.html), `bekkenbodem` [Cochrane, 624 women](https://cochranelibrary.com/cdsr/doi/10.1002/14651858.CD007471.pub4/pdf/CDSR/CD007471/CD007471_abstract.pdf), `omega3` [Cochrane, 70 trials](https://www.cochrane.org/news/new-research-finds-omega-3-fatty-acids-reduce-risk-premature-birth), `calcium` [NVOG guideline](https://richtlijnendatabase.nl/richtlijn/hypertensieve_aandoeningen_in_de_zwangerschap/calciumsuppletie_tijdens_de_zwangerschap.html), `rugpijn` [Cochrane 2013](https://pubmed.ncbi.nlm.nih.gov/23904227/), `kinkhoest` [Eurosurveillance 2026](https://www.eurosurveillance.org/content/10.2807/1560-7917.ES.2026.31.15.2500919), `griep` [RIVM](https://www.rivm.nl/griep-griepprik/griepprik/zwangerschap), `zijslapen` [Cronin 2019](https://pubmed.ncbi.nlm.nih.gov/31193832/), `steun` [Cochrane, 15,858 women](https://pmc.ncbi.nlm.nih.gov/articles/PMC6491161), `voorlezen` [DeCasper and Spence 1986, described here](https://bpb-us-e2.wpmucdn.com/labs.utdallas.edu/dist/c/104/files/2020/12/DPBSpenceLongTermMemory.pdf), `perineum` [Cochrane, 2,497 women](https://cochranelibrary.com/cdsr/doi/10.1002/14651858.CD005123.pub3/pdf/CDSR/CD005123/CD005123_abstract.pdf).
- After the birth, **Groei → Gewicht → Met echo's** shows the scans and the weighings of a baby in one chart, up to 3 months, and says whether the baby is catching up with the average. Before and after the birth are compared separately, because the curves come from different studies. The link between baby and scans is stored in the `echo_<babyId>` setting.
- The contraction timer and the waters card are at the last stop of the slider (**Bevalling**), also reachable with a link from 28 weeks. Once a contraction (last 12 hours) or broken waters are recorded, the screen only shows what you need during labour (contractions, calling, progress, birth); planning, growth, blood pressure and complaints are behind one button.
- **Weeks pregnant** and days to go. Also the average weight for that week with the P10–P90 range: the WHO curve for boys or girls for a single baby if the sex is filled in, otherwise the curve of the Dutch ultrasound standard (Hadlock; next to the WHO curve it can be switched on in the legend), separate figures for twins and triplets (own or shared placenta), none for quadruplets (see [Growth reference data](#growth-reference-data)). An estimated weight from a growth scan can be entered per baby if you were given one; it is marked as an estimate and never reaches the growth charts. From the first scan on (from two for quadruplets), a chart per week of pregnancy (up to the average week of birth) shows them, one line per baby, against that average and range; for twins and triplets a dashed line shows the single-baby average for comparison. Each scan also shows how many percent it is above or below the average for that exact day. The app gives no judgement.
- **Blood pressure**: enter a reading, with the heart rate if you like; from two readings on, a chart per week of pregnancy. If the latest reading of the past 24 hours is 140/90 or higher ([guideline](https://richtlijnendatabase.nl/richtlijn/basis_prenatale_zorg/hypertensieve_aandoeningen_in_de_zwangerschap.html)), the app says to call today; from 160/110 ([severe](https://richtlijnendatabase.nl/gerelateerde_documenten/bijlage/7871/1/4/Definities%20en%20afkortingen.html)) to call right away. The average line comes from [Green 2020](https://ora.ox.ac.uk/objects/uuid:5d673fd7-b17a-42a2-881f-67bdf450fede), which gives numbers for weeks 12, 19 and 40; in between the line is straight.
- **Complaints**: pick one from a list or write your own. For blood loss, and from 20 or 26 weeks also for headache, seeing stars, pain in the upper belly or less movement, the app says to call. Read-only users see neither blood pressure nor complaints.
- **Contraction timer**: one button for start and end, with the average length and interval over the past hour in plain sentences and whether they come closer together. It says which pattern it sees, with a small chart in which every contraction is a bar on the time axis, and the last three as contractions per 10 minutes, the way hospitals count, and when to call. It never only reassures, and before 37 weeks or with multiples the advice to call right away comes before any pattern ([Ouders van Nu](https://www.oudersvannu.nl/zwanger/bevalling/voorweeen), [dilation](https://www.oudersvannu.nl/zwanger/bevalling/ontsluiting)). What you agreed with your midwife is shown below it. A small bar from the first contraction to the birth shows the stages (tap one) and what you hear in the hospital: dilation, contractions per 10 minutes and a note, one tap per number so a partner can keep up. From two examinations on there is a chart of the dilation; the app never estimates it. The stages come with their average length and your own times ([pushing](https://www.oudersvannu.nl/zwanger/bevalling/uitdrijving), [placenta](https://www.oudersvannu.nl/zwanger/bevalling/nageboorte)).
- **Waters broken** (time and colour) and a **call button** with your own number.
- The app says to call right away for green, brown, dark yellow or red fluid, and for contractions or broken waters before 37 weeks ([deverloskundige.nl](https://deverloskundige.nl/themas/bevallen/spontaan-gebroken-vliezen), [Ouders van Nu](https://www.oudersvannu.nl/zwanger/bevalling/wanneer-de-verloskundige-bellen)).
- **Baby is geboren** adds the baby, or all babies of a multiple birth at once, and ends the pregnancy screen. The notes can be read back on the **Moeder** tab, with **Zo ging de bevalling**: everything noted in order, how long it took, and one chart with the dilation and every contraction. False labour from days earlier (more than 12 hours without a note) is left out. People with read-only access only see the weeks and the average.

The demo has it as a fourth button next to the babies; it shows a twin pregnancy, so the comparison with a single baby is visible. `?demo=zwanger` opens it directly. The code is under `ZWANGER` in `index.html`.

### Handover and printable overview

- **Handover:** tap **🔄 Overdracht** on the Vandaag screen to see feedings, diapers, the last breast side, temperature, vitamins, running timers and notes since your own last entry or the last 2–24 hours. Share it as text with one tap.
- **Printable overview:** on the **Tijdlijn** screen, tap **📄 Overzicht afdrukken**, choose a period and save it as PDF from the print window. It contains charts (feedings, breast and bottle, diapers, and weight and length on the Dutch growth curves), a table per day of life, weight and length, temperatures, feedings and notes. The **Moeder** tab has a separate overview with recovery, medicines and pumping.

### Offline use

Without internet you can keep logging as usual. A label at the top shows how many entries are still waiting (⏳). They are sent automatically as soon as there is a connection again and you are signed in; tap the label to try right away. Don't sign out or unlink the log while entries are waiting, or they are lost (the app asks first).

### Diaper check

For the first 6 weeks, the **Vandaag** screen shows wet and dirty diapers for the current day of life (counted from the time of birth) against a cautious minimum, and the timeline has a **Per dag** view. A dirty diaper that is also wet counts as a wet diaper. Minimums used (breastfeeding): days 1–2 at least 1 wet and 1 dirty, day 3 at least 3 and 2, day 4 at least 4 and 2, from day 5 at least 5 and 2. With mostly bottle feeding, 1 dirty diaper a day is enough from day 5. Sources: [Medela](https://medela.com/020-articles/lactation-professionals/research/nl/1-krijg-mijn-baby-voldoende-moedermelk.pdf) and [Laurentius Ziekenhuis](https://www.laurentiusziekenhuisroermond.nl/files/35955/naar+huis+met+je+baby.pdf).

### Growth charts

The **Groei** tab shows weight and length on top of the Dutch reference curves: the average (0 SD) and the spread (±1 and ±2 SD). About 95% of children are between −2 and +2 SD. What matters most is the trend: does the baby roughly follow the curves?

- **Born at term (37 weeks or more):** the curves of the Fifth Dutch Growth Study. They start at 1 week (girls) or 2 weeks (boys). Earlier measurements are shown but not scored, because newborns normally lose some weight in the first days.
- **Born premature (25–36 weeks):** set the gestational age in the baby profile and the app switches to the TNO curves for exactly that gestational age. These start at birth and use the real (calendar) age, so you don't need to correct the age yourself. Babies born before 25 weeks use the 25-week curves.

> **Not medical advice.** Alerts and charts are aids only. If you are worried about your baby's health, contact your maternity nurse, midwife, GP or consultatiebureau. In an emergency, call 112.

## Development

The app is plain HTML and JavaScript without a build step. The tests use Playwright and run the real `index.html` against a log that is already on the device (Google is blocked), so they need no Google account:

```sh
npm ci
npx playwright install chromium
npm test
```

GitHub Actions runs the same tests on every pull request and every push to `main` (`.github/workflows/tests.yml`).

**Version number.** The service worker caches the app under a version number (`CACHE` in `sw.js`, shown as `APP_VERSION` in Settings). When you push a change to `main` without raising it, `.github/workflows/versie.yml` raises it for you and asks GitHub Pages to rebuild. Raising it by hand also works; the workflow then does nothing.

**Custom domain.** The `CNAME` file holds the custom domain (`kraamapp.nl`). Leave it in place: GitHub Pages removes it when you clear the custom domain under **Settings → Pages**, and adds it again when you fill it in.

**Previous domain.** `kraamhulp.online` is on ordinary web hosting (Vimexx): a copy of the app plus `oud-adres/.htaccess` in `public_html`. Adding `oud-adres/verhuisd.html` next to it turns every page there into the redirect to the new domain; it also moves the login, settings and unsent entries on the device.

## Self-hosting on GitHub Pages

### 1. Publish the files

1. Create a public repository and upload all files from this repository, including the `icons` folder (see [Project structure](#project-structure)).
2. Go to **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
3. After a minute the app is live at `https://YOURNAME.github.io/REPONAME/`.
4. Optional, your own domain: enter it under **Settings → Pages → Custom domain**, point the domain's DNS to GitHub (see [GitHub's guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site)) and tick **Enforce HTTPS**. Then use your own domain instead of `YOURNAME.github.io` in the Google Cloud steps below.

### 2. Set up Google Cloud

1. Create a project at [console.cloud.google.com](https://console.cloud.google.com). The **project number** (digits only) is your `APP_ID`.
2. Enable **Google Sheets API**, **Google Drive API** and **Google Picker API**.
3. **Google Auth Platform → Branding:** add the app name, your email, the home page, privacy policy and terms links, and `github.io` as authorized domain. Leave the logo empty: uploading one requires Google verification.
4. **Data Access:** add the scope `.../auth/drive.file` (non-sensitive, no verification needed).
5. **Audience:** set user type to External and click **Publish app**, otherwise logins expire after 7 days.
6. **Credentials → OAuth client ID** (Web application): add `https://YOURNAME.github.io` as authorized JavaScript origin (no path, no trailing slash). This is your `CLIENT_ID`.
7. **Credentials → API key:** restrict it to websites `https://YOURNAME.github.io/*` and to the **Picker API** only. This is your `API_KEY`.

### 3. Fill in the config

In `index.html`, at the top of the script:

```js
const CLIENT_ID = 'xxxxxxxx.apps.googleusercontent.com';
const API_KEY   = 'your API key';
const APP_ID    = '123456789012';   // project number, digits only
```

The client ID and API key are meant to be public, as long as they are restricted as described above.

### 4. Optional: stay signed in

Without this step the app works, but logins last one hour. You need any web hosting with HTTPS and PHP 7.4 or newer (with curl and openssl).

1. Pick an address for the server, for example `https://login.example.com/`, with an HTTPS certificate. In DirectAdmin, add the subdomain as a separate domain if your main domain points elsewhere (such as GitHub Pages); otherwise the certificate request fails on the main domain.
2. Google Cloud → **Google Auth Platform → Clients → your web client**: add that address (with trailing slash) as **Authorized redirect URI**, and create a client secret with **Add secret**. The full secret is shown only once.
3. Upload `inlogserver/index.php`. Upload `inlogserver/config.voorbeeld.php` as `config.php` next to it, with the secret, your client ID and your own URLs filled in. Never commit `config.php`.
4. Open the address. It should say that the server is ready (*klaar voor gebruik*).
5. Set `LOGIN_SERVER` in `index.html` to that address, or to `''` to do without. The app checks by itself whether the server is available.

Changing the client secret signs everyone out once.

Also replace the contact email address in `privacy.html` and `terms.html` with your own.

### 5. Releasing an update

Installed apps cache the app files. When you change anything, raise the version number in **both** places so phones pick up the update:

- `APP_VERSION` in `index.html` (shown at the bottom of **Instellingen**, the gear at the top right)
- `CACHE` in `sw.js`

Open apps check for a new version when they start and reload themselves automatically.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `origin_mismatch` / `redirect_uri_mismatch` | The authorized JavaScript origin must be exactly `https://YOURNAME.github.io` |
| File picker does not open | Enable the Picker API, check the API key restrictions and that `APP_ID` is the project number |
| Asked to log in again after an hour | The sign-in server is not reachable or not set up; open its address to check |
| Asked to log in again after a week | The app is still in *Testing*; publish it to production |
| "Google hasn't verified this app" | Normal for your own app: click **Advanced → Go to Kraamapp** |
| No install option or no icon | Check that the `icons` folder, `manifest.webmanifest` and `sw.js` are uploaded |
| Old version still showing | Close the app completely and reopen it. Still old? Remove it from the home screen, open the site in the browser and add it again |
| Growth tab asks for the profile | Fill in the date of birth and sex in **Instellingen** |

## Project structure

```
index.html             the whole app (HTML, CSS, JS)
manifest.webmanifest   web app manifest (name, colours, icons)
sw.js                  service worker (offline start and updates)
demo.js                example data for the demo, only loaded when the demo is opened
aflezen.js             reads a thermometer, scale or blood pressure monitor with the camera, only loaded when used
aflezen.bin            the trained network for aflezen.js (int8 weights)
aflezen-druk.bin       the same network, trained for blood pressure monitors
oud-adres/             page for a previous address: moves on-device data and links to the new one
inlogserver/           optional sign-in server (PHP) that keeps you signed in
privacy.html           privacy policy
terms.html             terms of service
icons/
  icon-192.png
  icon-512.png
  icon-maskable-512.png
  apple-touch-icon.png
README.md              this file
LICENSE                MIT license
```

## Growth reference data

Babies born at term use the reference values of the Fifth Dutch Growth Study (TNO, 2009):

> Schönbeck Y, Talma H, van Dommelen P, Bakker B, Buitendijk SE, HiraSing RA, van Buuren S (2011). *Increase in Prevalence of Overweight in Dutch Children and Adolescents: A Comparison of Nationwide Growth Studies in 1980, 1997 and 2009.* PLoS ONE 6(11): e27608. [doi:10.1371/journal.pone.0027608](https://doi.org/10.1371/journal.pone.0027608)

Premature babies (25–36 weeks) use the TNO references for preterm children:

> Bocca-Tjeertes IFA, van Buuren S, Bos AF, Kerstens JM, ten Vergert EM, Reijneveld SA (2012). *Growth of Preterm and Full-term Children Aged 0-4 years: Integrating Median Growth and Variability in Growth Charts.* Journal of Pediatrics 161(3): 460–465.e1. [PubMed 22513269](https://pubmed.ncbi.nlm.nih.gov/22513269/)

Average weight before birth, per baby. Twins (`EFW_EIGEN`, `EFW_GEDEELD`; P10 and P90 converted from the published P5, P50 and P95):

> Stirrup OT, Khalil A, D'Antonio F, Thilaganathan B, on behalf of STORK (2015). *Patterns of Second- and Third-Trimester Growth and Discordance in Twin Pregnancy*, table S1. [UCL Discovery](https://discovery.ucl.ac.uk/id/eprint/1530430)

Triplets (`EFW_DRIE`; ultrasound estimates of 368 babies from 123 pregnancies, weeks 14–34; P10, P50 and P90 from table 2. The table jumps from week to week, so the app smooths it: every week counts together with its neighbours):

> Vora NL, Ruthazer R, House M, Chelmow D (2006). *Triplet ultrasound growth parameters.* Obstetrics & Gynecology, March 2006, table 2. [PubMed 16507943](https://pubmed.ncbi.nlm.nih.gov/16507943/)

If you fill in whether the triplets share a placenta, the whole triplet curve moves by the difference in median between that group and all triplets (at most 5%, from week 20) in:

> Min SJ, Luke B, Min L, et al. (2004). *Birth weight references for triplets.* American Journal of Obstetrics and Gynecology 191: 809–814, table II. [PubMed 15467546](https://pubmed.ncbi.nlm.nih.gov/15467546/)

The even lower P10 that study found with a shared placenta (30 babies at 34 weeks) is deliberately left out, so that a baby falling behind does not look normal.

Single pregnancies (`EFW`, calculated from the formula; prescribed by the Dutch [Kwaliteitsnorm Foetale Echoscopische Parameters](https://www.nvog.nl/wp-content/uploads/2026/04/Kwaliteitnorm-Foetale-Echoscopische-Parameters.pdf), NVOG 2026, based on American data):

> Hadlock FP, Harrist RB, Martinez-Poyer J (1991). *In utero analysis of fetal growth: a sonographic weight standard.* Radiology 181(1): 129–133. [PubMed 1887021](https://pubmed.ncbi.nlm.nih.gov/1887021/)

Single pregnancies with a known sex (`EFW_WHO`, before birth and in **Met echo's** after birth; read-only users keep seeing Hadlock before birth, so the line does not give the sex away):

> Kiserud T, Piaggio G, Carroli G, et al. (2017). *The World Health Organization Fetal Growth Charts.* PLoS Medicine 14(1): e1002220, tables 14 and 15. [doi:10.1371/journal.pmed.1002220](https://doi.org/10.1371/journal.pmed.1002220)

**Plek** and **Eigen lijn** above the scan chart: where the latest scan is compared with the average, and whether the baby keeps the position of the first scan. Bending off means at least 20 percentiles with at least 2 weeks in between, as in the Dutch [guideline on fetal growth restriction](https://www.nvog.nl/wp-content/uploads/2017/12/Foetate-groeirestricie-FGR-15-09-2017.pdf) (NVOG 2017), applied as 0.52 SD so it also works for very small babies. The app only says it after two scans in a row in the same direction.

The values for ages 0–2 years were taken from [growthcharts/nlreferences](https://github.com/growthcharts/nlreferences).

## License

[MIT](LICENSE) © 2026 Jacco Hogen Esch
