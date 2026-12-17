/* Vanadzor '93 — languages. The English text in the code is the key; HY holds the Armenian.
   VZ.t('text') or VZ.t(['Task {0} of {1}', 3, 27]) returns the text in the current language.
   Anything without a translation is shown in English. */
(function () {
  const HY = {
    /* ---------- title, pause, buttons ---------- */
    "Vanadzor '93": '1993-ի ձմեռ',
    'Winter in the Pambak valley. Kirovakan was renamed Vanadzor in 1992. The power comes on two hours a day, the radiators are cold, and your family needs bread, firewood and kerosene before dark.':
      'Ձմեռ է Փամբակի հովտում։ 1992-ին Կիրովականը վերանվանվեց Վանաձոր։ Լույսը տալիս են օրը երկու ժամ, մարտկոցները սառն են, իսկ ընտանիքիդ մինչև մութն ընկնելը հաց, վառելափայտ և նավթ է պետք։',
    'Building the city…': 'Քաղաքը կառուցվում է…',
    'Start': 'Սկսել', 'Continue': 'Շարունակել', 'Could not start: {0}': 'Չհաջողվեց սկսել. {0}',
    '<b>WASD</b> walk · <b>Shift</b> run · <b>Hold left mouse + drag</b> look': '<b>WASD</b> քայլել · <b>Shift</b> վազել · <b>Մկնիկի ձախ կոճակը սեղմած շարժել</b> նայել շուրջը',
    '<b>E</b> use, get in or out of the car · <b>R</b> car radio · <b>M</b> map': '<b>E</b> գործողություն, մեքենա նստել կամ իջնել · <b>R</b> ռադիո · <b>M</b> քարտեզ',
    '<b>T</b> speed up time · <b>O</b> winter / autumn · <b>P</b> graphics quality · <b>G</b> հայերեն / English': '<b>T</b> արագացնել ժամանակը · <b>O</b> ձմեռ / աշուն · <b>P</b> գրաֆիկայի որակ · <b>G</b> հայերեն / English',
    'A stylised Vanadzor. Street and place names follow OpenStreetMap; the layout is compressed and not to scale.': 'Սա ոճավորված Վանաձոր է։ Փողոցների և վայրերի անունները վերցված են OpenStreetMap-ից, իսկ հատակագիծը սեղմված է և մասշտաբով չէ։',
    'Paused': 'Դադար',
    '<b>WASD / arrows</b> walk or drive · <b>Shift</b> run · <b>Space</b> jump or brake': '<b>WASD / սլաքներ</b> քայլել կամ վարել · <b>Shift</b> վազել · <b>Space</b> ցատկել կամ արգելակել',
    '<b>Hold left mouse + drag</b> look · <b>Wheel</b> zoom': '<b>Մկնիկի ձախ կոճակը սեղմած շարժել</b> նայել շուրջը · <b>Անիվ</b> մոտեցնել',
    '<b>L</b> capture the mouse for free look · <b>Esc</b> free it again': '<b>L</b> կողպել մկնիկը՝ ազատ նայելու համար · <b>Esc</b> ազատել',
    '<b>E</b> use, enter or leave the Zhiguli · <b>H</b> horn': '<b>E</b> գործողություն, «Ժիգուլի» նստել կամ իջնել · <b>H</b> ազդանշան',
    '<b>R</b> car radio on/off · <b>[ ]</b> previous / next song · <b>Add your songs</b> on the radio panel': '<b>R</b> միացնել/անջատել ռադիոն · <b>[ ]</b> նախորդ / հաջորդ երգ · <b>Ավելացնել երգեր</b>՝ ռադիոյի վահանակից',
    '<b>M</b> map: wheel zooms, drag moves, click sets or removes a mark · <b>V</b> first person · <b>T</b> time ×20': '<b>M</b> քարտեզ. անիվը մոտեցնում է, քաշելը՝ տեղաշարժում, սեղմելը դնում կամ հանում է նշան · <b>V</b> հերոսի աչքերով · <b>T</b> ժամանակը ×20',
    '<b>O</b> winter / autumn · <b>P</b> graphics quality · <b>N</b> sound · <b>G</b> հայերեն / English': '<b>O</b> ձմեռ / աշուն · <b>P</b> գրաֆիկայի որակ · <b>N</b> ձայն · <b>G</b> հայերեն / English',
    'Resume': 'Շարունակել', 'New game': 'Նոր խաղ',
    'Map': 'Քարտեզ', 'Jump': 'Ցատկ', 'Run': 'Վազք',
    'WASD move · Drag mouse look · L lock mouse · Esc free/pause · E use / car · M map · V view · T fast time · O season · P graphics · N sound · G հայերեն':
      'WASD շարժվել · մկնիկը քաշել՝ նայել · L կողպել մկնիկը · Esc ազատել/դադար · E գործողություն / մեքենա · M քարտեզ · V տեսք · T արագ ժամանակ · O եղանակ · P գրաֆիկա · N ձայն · G English',

    /* ---------- HUD ---------- */
    'Chapter {0} · Task {1} of {2}': 'Գլուխ {0} · Առաջադրանք {1}/{2}',
    'All tasks done': 'Բոլոր առաջադրանքները կատարված են',
    'Empty hands': 'Ձեռքերդ դատարկ են',
    'Cassettes {0}/8': 'Ձայներիզներ {0}/8',
    'Petrol': 'Բենզին',
    '{0} · January 1993 · day {1}': '{0} · հունվար 1993 · օր {1}',
    '{0} · October 1993 · day {1}': '{0} · հոկտեմբեր 1993 · օր {1}',
    'Vanadzor': 'Վանաձոր', 'Shamshadin': 'Շամշադին', 'Shamshadin (Tavush)': 'Շամշադին (Տավուշ)',
    'Electricity on': 'Լույս կա', 'No electricity · next {0}:00': 'Լույս չկա · կտան {0}:00-ին',
    'by bus': 'ավտոբուսով', '{0} m': '{0} մ', 'mark {0} m': 'նշան՝ {0} մ', '1 km': '1 կմ',
    'E — fill the tank': 'E — լցնել բաքը',
    'E — bus to Vanadzor': 'E — ավտոբուս դեպի Վանաձոր', 'E — bus to Shamshadin': 'E — ավտոբուս դեպի Շամշադին',
    'E — get out · R — radio · [ ] — change song · H — horn': 'E — իջնել · R — ռադիո · [ ] — փոխել երգը · H — ազդանշան',
    'E — drive the Zhiguli': 'E — նստել «Ժիգուլին»',
    'Winter, 1993. The power is on two hours a day.': '1993-ի ձմեռ։ Լույսը տալիս են օրը երկու ժամ։',
    'Welcome back.': 'Բարի վերադարձ։',

    /* ---------- map ---------- */
    'Find me': 'Գտնել ինձ', 'Clear marks': 'Ջնջել նշանները', 'Close': 'Փակել',
    '{0}, 1993 · wheel zooms, drag moves, click sets or removes a mark · M closes': '{0}, 1993 · անիվը մոտեցնում է, քաշելը՝ տեղաշարժում, սեղմելը դնում կամ հանում է նշան · M՝ փակել',
    '{0}, 1993 · pinch to zoom, drag to move, tap to mark': '{0}, 1993 · երկու մատով մոտեցրու, քաշիր՝ տեղաշարժելու, հպիր՝ նշելու համար',
    'Mark reached': 'Հասար նշանին',

    /* ---------- items ---------- */
    'Bread': 'Հաց', 'Firewood': 'Վառելափայտ', 'Kerosene': 'Նավթ', 'Water canister': 'Ջրի տարա', 'Medicine': 'Դեղ', 'Wool socks': 'Բրդե գուլպա', 'Sack of flour': 'Ալյուրի պարկ',
    'Persimmons': 'Արքայանարինջ', 'Warm lavash': 'Տաք լավաշ', 'Aid box': 'Օգնության արկղ', 'Parcel for Berd': 'Ծանրոց Բերդի համար', 'Jar of honey': 'Մեղրի բանկա',

    /* ---------- chapter 1 ---------- */
    'The bread line': 'Հացի հերթը',
    'Bread comes by ration coupon. Go to the bakery (the sign says ՀԱՑ) and stand in line. Press E at the door.': 'Հացը տալիս են կտրոններով։ Գնա հացի խանութ (ցուցանակին գրված է՝ ՀԱՑ) և հերթ կանգնիր։ Դռան մոտ սեղմիր E։',
    'E — join the bread line': 'E — կանգնել հացի հերթին',
    'Waiting in the bread line…': 'Հերթ ես կանգնել հացի համար…',
    'One loaf of bread': 'Մեկ հաց', 'Still warm. Do not eat it on the way.': 'Դեռ տաք է։ Ճանապարհին չուտես։',
    'The flat is freezing and the radiators are dead. Gather 5 bundles of firewood in the city park.': 'Տունը սառնամանիք է, մարտկոցները չեն տաքանում։ Քաղաքային այգում հավաքիր 5 կապ վառելափայտ։',
    'Five bundles of firewood': 'Հինգ կապ վառելափայտ', 'Heavy, but it will keep the stove going.': 'Ծանր է, բայց վառարանը չի հանգչի։',
    'Buy a can of kerosene for the lamp. Find the blue barrels (ՆԱՎԹ) at the market and press E.': 'Լամպի համար մի բիդոն նավթ գնիր։ Շուկայում գտիր կապույտ տակառները (ՆԱՎԹ) և սեղմիր E։',
    'E — buy kerosene': 'E — նավթ գնել', 'Haggling over kerosene…': 'Սակարկում ես նավթի գինը…',
    'A can of kerosene': 'Մի բիդոն նավթ', 'Enough for the lamp for a week.': 'Լամպին մի շաբաթ կհերիքի։',
    'Home before dark': 'Տուն՝ մինչև մութն ընկնելը',
    'Carry everything home to building 12. Father’s Zhiguli is parked outside. Press E near it to drive.': 'Ամեն ինչ տար տուն՝ 12-րդ շենք։ Հայրիկի «Ժիգուլին» կանգնած է դրսում։ Նստելու համար մոտեցիր և սեղմիր E։',
    'You made it home': 'Տանն ես', 'Bread, firewood and kerosene. Tonight the family stays warm.': 'Հաց, փայտ ու նավթ։ Այս գիշեր ընտանիքը չի մրսի։',

    /* ---------- chapter 2 ---------- */
    'Water for the kettle': 'Ջուր՝ թեյնիկի համար',
    'The taps run dry by day. Fill the canister at the pulpulak, the little stone drinking fountain on the central square. Press E.': 'Ցերեկը ծորակից ջուր չի գալիս։ Տարան լցրու կենտրոնական հրապարակի քարե պուլպուլակից։ Սեղմիր E։',
    'E — fill the canister': 'E — լցնել տարան', 'Filling the canister…': 'Լցնում ես տարան…',
    'Twenty litres of spring water': 'Քսան լիտր աղբյուրի ջուր', 'Ice-cold. Your fingers ache.': 'Սառույցի պես է։ Մատներդ ցավում են։',
    'Medicine for grandmother': 'Դեղ տատիկի համար',
    'Grandma Siranush has a bad cough. Buy medicine at the pharmacy (ԴԵՂԱՏՈՒՆ) on the central square. Press E.': 'Սիրանուշ տատիկը ուժեղ հազում է։ Դեղ գնիր կենտրոնական հրապարակի դեղատնից (ԴԵՂԱՏՈՒՆ)։ Սեղմիր E։',
    'E — ask the pharmacist': 'E — դիմել դեղագործին', 'The pharmacist counts out pills…': 'Դեղագործը հաշվում է հաբերը…',
    'Cough syrup and aspirin': 'Հազի օշարակ և ասպիրին', 'Humanitarian aid, the label is in German.': 'Մարդասիրական օգնություն է, պիտակը գերմաներեն է։',
    'Visit grandmother': 'Այցելություն տատիկին',
    'She is lighting candles at the Holy Mother of God church by the river. Bring her the medicine and press E.': 'Նա մոմ է վառում գետի մոտի Սուրբ Աստվածածին եկեղեցում։ Դեղը տար նրան և սեղմիր E։',
    'E — talk to grandma Siranush': 'E — խոսել Սիրանուշ տատիկի հետ', 'Grandma Siranush': 'Սիրանուշ տատիկ',
    '“Bless you, child. Take these socks I knitted to your uncle Armen at ԴՈՒՑ.”': '«Օրհնված լինես, բալես։ Այս գուլպաները ես եմ գործել, տար քեռի Արմենին՝ ԴՈՒՑ»։',
    'The Zhiguli is running on fumes. Drive to the roadside sellers on the western highway: petrol in glass jars (ԲԵՆԶԻՆ). Press E.': '«Ժիգուլիի» բենզինը վերջանում է։ Գնա արևմտյան մայրուղի. ճամփեզրին բենզին են վաճառում ապակե բանկաներով (ԲԵՆԶԻՆ)։ Սեղմիր E։',
    'E — buy petrol': 'E — բենզին գնել', 'Pouring petrol from jars through a funnel…': 'Բանկաներից ձագարով բենզին եք լցնում…',
    'Twenty litres of petrol': 'Քսան լիտր բենզին', 'It smells a little of diesel. It will do.': 'Մի քիչ սոլյարկայի հոտ է գալիս։ Ոչինչ, կգնա։',
    'Uncle Armen': 'Քեռի Արմենը',
    'Uncle Armen serves at ԴՈՒՑ, the military town. Hand the wool socks to the sentry at the gate (press E).': 'Քեռի Արմենը ծառայում է ԴՈՒՑ-ում՝ զինվորական ավանում։ Բրդե գուլպաները տուր դարպասի ժամապահին (սեղմիր E)։',
    'E — talk to the sentry': 'E — խոսել ժամապահի հետ', 'The sentry': 'Ժամապահը',
    '“I will pass them to Armen. He says: drive carefully, the roads are icy.”': '«Կփոխանցեմ Արմենին։ Ասում է՝ զգույշ վարեք, ճանապարհները սառցակալած են»։',
    'The Yerevan train': 'Երևանի գնացքը',
    'Cousin Gayane is coming from Yerevan. Meet her on the railway station platform and press E.': 'Զարմուհիդ՝ Գայանեն, գալիս է Երևանից։ Դիմավորիր նրան կայարանի կառամատույցում և սեղմիր E։',
    'E — wait for the train': 'E — սպասել գնացքին', 'Waiting for the delayed train…': 'Սպասում ես ուշացող գնացքին…', 'Cousin Gayane': 'Զարմուհի Գայանեն',
    '“The train stopped four times. At least there was no shooting near Ijevan.”': '«Գնացքը չորս անգամ կանգնեց։ Լավ է՝ գոնե Իջևանի մոտ չէին կրակում»։',
    'The evening news': 'Երեկոյան լուրերը',
    'Bring Gayane home to building 12. When the electricity comes on at 19:00 the whole family gathers around the TV.': 'Գայանեին տար տուն՝ 12-րդ շենք։ Երբ 19:00-ին լույսը տան, ամբողջ ընտանիքը կհավաքվի հեռուստացույցի շուրջ։',
    'The electricity is on': 'Լույսը տվեցին',
    'Everyone crowds around the TV: news, then a Brazilian soap opera. A good day.': 'Բոլորը հավաքվել են հեռուստացույցի շուրջ. լուրեր, հետո՝ բրազիլական սերիալ։ Լավ օր էր։',
    'Waiting for the electricity by candlelight…': 'Մոմի լույսի տակ սպասում եք, որ լույսը տան…',

    /* ---------- chapter 3 ---------- */
    'Flour for aunt Anahit': 'Ալյուր մորաքույր Անահիտի համար',
    'Aunt Anahit in Paravakar, the village on the hills above the city, has run out of flour. Buy a sack from the flour trader at the market (by the blue barrels). Press E.': 'Քաղաքից վեր, բլուրների վրա Պառավաքար գյուղն է։ Այնտեղ ապրող մորաքույր Անահիտի ալյուրը վերջացել է։ Շուկայում, կապույտ տակառների մոտ, ալյուրավաճառից մի պարկ գնիր։ Սեղմիր E։',
    'E — buy a sack of flour': 'E — գնել մի պարկ ալյուր', 'Weighing the flour…': 'Կշռում են ալյուրը…',
    'A sack of flour': 'Մի պարկ ալյուր', 'Iranian flour, 25 kg. Heavy. The Zhiguli would help.': 'Իրանական ալյուր, 25 կգ։ Ծանր է. «Ժիգուլին» կօգնի։',
    'Paravakar': 'Պառավաքար',
    'Take the road from the north-east corner of the city up into the hills to Paravakar. Aunt Anahit’s house is next to the school, with a blue gate and a walnut tree. Press E at the gate.': 'Քաղաքի հյուսիսարևելյան անկյունից ճանապարհով բարձրացիր բլուրները՝ Պառավաքար։ Մորաքույր Անահիտի տունը դպրոցի կողքին է. կապույտ դարպաս ունի և ընկուզենի։ Դարպասի մոտ սեղմիր E։',
    'E — knock on aunt Anahit’s gate': 'E — թակել մորաքույր Անահիտի դարպասը', 'Aunt Anahit': 'Մորաքույր Անահիտ',
    '“Flour! Now I can bake lavash. While the tonir heats up, pick the last persimmons in the garden for your grandmother.”': '«Ալյո՜ւր։ Հիմա լավաշ կթխեմ։ Մինչև թոնիրը տաքանա, այգուց տատիկիդ համար վերջին արքայանարինջները քաղիր»։',
    'Winter persimmons': 'Ձմռան արքայանարինջ',
    'The persimmons stay on the bare trees until the frost makes them sweet. Pick 6 in the garden behind aunt Anahit’s house.': 'Արքայանարինջը մնում է մերկ ծառերին, մինչև սառնամանիքից քաղցրանա։ Մորաքույր Անահիտի տան հետևի այգում քաղիր 6 հատ։',
    'Six persimmons': 'Վեց արքայանարինջ',
    '“Sweet as honey after the frost. Now: the shepherd lost three sheep up on the slopes. Can you find them?”': '«Սառնամանիքից հետո մեղրի պես քաղցր են։ Հիմա լսիր. հովիվը լանջերին երեք ոչխար է կորցրել։ Կգտնե՞ս»։',
    'Lost sheep': 'Կորած ոչխարները',
    'Three sheep wandered off from the flock above the village. Find them on the slopes and walk up to each one to send it back to the flock.': 'Գյուղից վեր երեք ոչխար հեռացել են հոտից։ Գտիր նրանց լանջերին և մոտեցիր ամեն մեկին, որ վերադառնա հոտ։',
    'Baa!': 'Բե՜ե', 'The sheep trots back to the flock. {0} to go.': 'Ոչխարը վազում է դեպի հոտը։ Մնաց ևս {0}։',
    'All three sheep are back': 'Երեք ոչխարն էլ տեղում են',
    'The shepherd waves his stick. Aunt Anahit hands you a stack of lavash: “For the boys at the post, while it is warm.”': 'Հովիվը թափահարում է մահակը։ Մորաքույր Անահիտը քեզ մի կապ լավաշ է տալիս. «Դիրքի տղաների համար, քանի տաք է»։',
    'Lavash for the post': 'Լավաշ՝ դիրքի համար',
    'The village boys keep watch at the border post on the east edge of Paravakar: sandbags, a watchtower and a flag. Bring them aunt Anahit’s lavash (press E).': 'Գյուղի տղաները հերթապահում են Պառավաքարի արևելյան ծայրի սահմանային դիրքում. ավազապարկեր, դիտաշտարակ և դրոշ։ Տար նրանց մորաքույր Անահիտի լավաշը (սեղմիր E)։',
    'E — hand over the lavash': 'E — տալ լավաշը',
    '“Lavash! Tell Anahit we kiss her hands. Quiet today: only the dogs barking across the valley.”': '«Լավա՜շ։ Անահիտին ասա՝ ձեռքերը համբուրում ենք։ Այսօր խաղաղ է. միայն ձորի մյուս կողմում են շները հաչում»։',
    'The old woman’s stone': 'Պառավի քարը',
    'Paravakar means “the old woman’s stone”. The rock stands at the west end of the village, past the cemetery lane. Go and see it.': 'Պառավաքար նշանակում է «պառավի քար»։ Ժայռը գյուղի արևմտյան ծայրում է, գերեզմանոցի ճանապարհից այն կողմ։ Գնա և տես։',
    'Seen from the lane, the rock does look like a bent old woman in a shawl.': 'Ճանապարհից նայելիս ժայռն իսկապես նման է շալով փաթաթված կորացած պառավի։',
    'The mountain above Paravakar': 'Պառավաքարի սարը',
    'Follow the footpath from the east end of the village up the mountain to the cross on the summit.': 'Գյուղի արևելյան ծայրից արահետով բարձրացիր սարը՝ մինչև գագաթի խաչը։',
    'On the summit': 'Գագաթին', 'Paravakar below, the whole city and the Pambak valley beyond. On a clear day, the mountains of Lori.': 'Ներքևում Պառավաքարն է, հեռվում՝ ամբողջ քաղաքն ու Փամբակի հովիտը։ Պարզ օրերին երևում են Լոռու սարերը։',

    /* ---------- chapter 4 ---------- */
    'Humanitarian aid': 'Մարդասիրական օգնություն',
    'Back in the city. Aid boxes are being handed out by list at the Palace of Culture on Hayk Square: one per family. Join the queue at the steps (press E).': 'Վերադարձիր քաղաք։ Հայկի հրապարակում՝ մշակույթի պալատի մոտ, ցուցակով օգնության արկղեր են բաժանում՝ ընտանիքին մեկ հատ։ Աստիճանների մոտ հերթ կանգնիր (սեղմիր E)։',
    'E — queue for the aid box': 'E — հերթ կանգնել արկղի համար', 'They are reading the list, building by building…': 'Կարդում են ցուցակը՝ շենք առ շենք…',
    'One aid box': 'Մեկ արկղ օգնություն', 'Powdered milk, rice, vegetable oil and a packet of candles.': 'Կաթի փոշի, բրինձ, բուսական յուղ և մի տուփ մոմ։',
    'The domiks': 'Դոմիկները',
    'Mother says half the box goes to her friend Seda. Her family lost their flat in the earthquake of 1988 and still lives in a domik, a metal hut, in the row beyond the last bridge in the south-west. Find the fire by the huts and press E.': 'Մայրիկն ասում է՝ արկղի կեսը տանք իր ընկերուհի Սեդային։ Նրա ընտանիքը 1988-ի երկրաշարժին կորցրել է բնակարանը և մինչև հիմա ապրում է դոմիկում՝ մետաղե տնակում, քաղաքի հարավարևմուտքում, վերջին կամրջից այն կողմ։ Տնակների մոտ գտիր կրակը և սեղմիր E։',
    'E — give Seda the aid box': 'E — արկղը տալ Սեդային', 'Seda': 'Սեդա',
    '“Five winters in this tin box. But come in, come in: the stove is hot and there is tea.”': '«Հինգ ձմեռ է՝ այս թիթեղե տուփի մեջ ենք։ Բայց ներս արի, ներս արի. վառարանը տաք է, թեյ էլ կա»։',
    'A knock on the door': 'Հարևանի դուռը',
    'Go home to building 12. The neighbour, Mrs Varduhi, has had a fever for three days and the ambulance has no petrol. Knock on her door (press E).': 'Գնա տուն՝ 12-րդ շենք։ Հարևանուհին՝ տիկին Վարդուհին, երեք օր է՝ ջերմություն ունի, իսկ շտապօգնությունը բենզին չունի։ Թակիր նրա դուռը (սեղմիր E)։',
    'E — knock on Mrs Varduhi’s door': 'E — թակել տիկին Վարդուհու դուռը', 'Mrs Varduhi': 'Տիկին Վարդուհի',
    '“I can walk, child, I can walk… just slowly.” She cannot. Get her to the hospital.': '«Կարող եմ քայլել, բալես, կարող եմ… միայն թե դանդաղ»։ Չի կարող։ Հասցրու նրան հիվանդանոց։',
    'To the hospital!': 'Դեպի հիվանդանո՜ց',
    'Drive Mrs Varduhi to the city hospital (ՀԻՎԱՆԴԱՆՈՑ) on Shirakatsi street, north of the centre, before the clock runs out. The Zhiguli is parked outside.': 'Քանի ժամանակը չի սպառվել, տիկին Վարդուհուն մեքենայով հասցրու քաղաքային հիվանդանոց (ՀԻՎԱՆԴԱՆՈՑ)՝ Շիրակացու փողոց, կենտրոնից հյուսիս։ «Ժիգուլին» կանգնած է դրսում։',
    'E — help her inside': 'E — օգնել, որ ներս մտնի',
    'In good hands': 'Հուսալի ձեռքերում', 'The doctor nods: “You came in time.” At home, mother has packed a parcel for uncle Hrach in Berd.': 'Բժիշկը գլխով է անում. «Ժամանակին եք եկել»։ Տանը մայրիկը ծանրոց է պատրաստել Բերդում ապրող քեռի Հրաչի համար։',
    'Too slow': 'Չհասցրիր', 'A neighbour’s Moskvich took her in the end. Go back to building 12 and try again.': 'Ի վերջո նրան հարևանի «Մոսկվիչով» տարան։ Վերադարձիր 12-րդ շենք և նորից փորձիր։',

    /* ---------- chapter 5 ---------- */
    'The bus to Berd': 'Բերդի ավտոբուսը',
    'Carry mother’s parcel to uncle Hrach in Berd, in the Shamshadin district of Tavush. The bus leaves from the stop on the station square (press E there).': 'Մայրիկի ծանրոցը տար քեռի Հրաչին՝ Բերդ, Տավուշի Շամշադինի շրջան։ Ավտոբուսը մեկնում է կայարանի հրապարակի կանգառից (այնտեղ սեղմիր E)։',
    'Berd, Shamshadin': 'Բերդ, Շամշադին', 'The bus winds down through the forests of Tavush.': 'Ավտոբուսը ոլորաններով իջնում է Տավուշի անտառների միջով։', 'Back over the pass to Vanadzor.': 'Լեռնանցքով՝ հետ, դեպի Վանաձոր։',
    'Uncle Hrach': 'Քեռի Հրաչը',
    'Uncle Hrach is a dispatcher at the Berd bus station. Find him at the door of the station building (ԱՎՏՈԿԱՅԱՆ) and press E.': 'Քեռի Հրաչը Բերդի ավտոկայանի կարգավարն է։ Գտիր նրան կայանի շենքի (ԱՎՏՈԿԱՅԱՆ) դռան մոտ և սեղմիր E։',
    'E — give uncle Hrach the parcel': 'E — ծանրոցը տալ քեռի Հրաչին',
    '“Coffee! Soap! Your mother is a saint. Take this honey, and do not leave Berd without seeing the fortress.”': '«Սո՜ւրճ։ Օճա՜ռ։ Մայրդ սուրբ կին է։ Այս մեղրը վերցրու, ու առանց ամրոցը տեսնելու Բերդից չգնաս»։',
    'The Tavush fortress': 'Տավուշի բերդը',
    'West of the town a road crosses the river; from its end a footpath zigzags up the hill to the ruins of the Tavush fortress. Climb to the walls.': 'Քաղաքից արևմուտք ճանապարհն անցնում է գետը, իսկ դրա վերջից արահետը ոլորաններով բարձրանում է բլուրը՝ դեպի Տավուշի բերդի ավերակները։ Բարձրացիր մինչև պարիսպները։',
    'Tavush fortress': 'Տավուշի բերդ', 'A thousand years of wind in these walls. Berd, “the fortress”, lies below in the valley.': 'Հազար տարվա քամի կա այս պարիսպներում։ Ներքևում՝ հովտում, Բերդ քաղաքն է, որի անունն էլ հենց «ամրոց» է նշանակում։',
    'Nor Varagavank': 'Նոր Վարագավանք',
    'Follow the road north from Berd up the valley towards Varagavan. On the terrace just below the village stands the monastery of Nor Varagavank. Light a candle for the family at the church door (press E).': 'Բերդից հյուսիս տանող ճանապարհով բարձրացիր հովիտն ի վեր՝ դեպի Վարագավան։ Գյուղից քիչ ներքև, դարավանդի վրա Նոր Վարագավանքն է։ Եկեղեցու դռան մոտ մոմ վառիր ընտանիքիդ համար (սեղմիր E)։',
    'E — light a candle': 'E — մոմ վառել', 'Lighting a candle…': 'Մոմ ես վառում…',
    'The flame holds in the draught. For grandmother, for uncle Armen at his post, for the lights to come back.': 'Բոցը քամուց չի հանգչում։ Տատիկի համար, դիրքում կանգնած քեռի Արմենի համար, լույսի վերադարձի համար։',
    'The road home': 'Տունդարձ',
    'It is a long way back over the pass. Take the bus to Vanadzor from the Berd bus station (press E at the shelter).': 'Լեռնանցքով հետդարձի ճամփան երկար է։ Բերդի ավտոկայանից նստիր Վանաձորի ավտոբուսը (կանգառի ծածկի տակ սեղմիր E)։',
    'Home again': 'Նորից տանը', 'Honey from Shamshadin on the table, and the whole family asking about Berd.': 'Սեղանին Շամշադինի մեղրն է, և ամբողջ ընտանիքը Բերդից է հարցնում։',
    'Free roam': 'Ազատ զբոսանք',
    'All errands done. Explore Vanadzor, Paravakar, Shamshadin and Noyemberyan, and find the 8 cassette tapes. The buses leave from the station square.': 'Բոլոր գործերն արված են։ Շրջիր Վանաձորով, Պառավաքարով, Շամշադինով և Նոյեմբերյանով, գտիր 8 ձայներիզները։ Ավտոբուսները մեկնում են կայարանի հրապարակից։',

    /* ---------- chapter 6: Noyemberyan ---------- */
    'Noyemberyan': 'Նոյեմբերյան', 'Noyemberyan (Tavush)': 'Նոյեմբերյան (Տավուշ)', 'E — bus to Noyemberyan': 'E — ավտոբուս դեպի Նոյեմբերյան',
    'Down the Debed gorge, past Alaverdi, and up into the hills by the border.': 'Դեբեդի կիրճով, Ալավերդու կողքով, հետո վեր՝ դեպի սահմանամերձ բլուրները։',
    'The bus to Noyemberyan': 'Նոյեմբերյանի ավտոբուսը',
    'Cousin Gayane has found work as a teacher in Noyemberyan, a border town in the north of Tavush. Take her box of books there. The bus leaves from the second stop on the station square (press E there).': 'Զարմուհի Գայանեն ուսուցչի աշխատանք է գտել Նոյեմբերյանում՝ Տավուշի հյուսիսի սահմանամերձ քաղաքում։ Նրա գրքերի արկղը տար այնտեղ։ Ավտոբուսը մեկնում է կայարանի հրապարակի երկրորդ կանգառից (այնտեղ սեղմիր E)։',
    'Books for School No. 2': 'Գրքեր թիվ 2 դպրոցի համար',
    'Carry the books to School No. 2 on Dprotsakanneri street, uphill from the bus station. Press E at the door.': 'Գրքերը տար թիվ 2 դպրոց՝ Դպրոցականների փողոց, ավտոկայանից վեր։ Դռան մոտ սեղմիր E։',
    'E — hand over the books': 'E — հանձնել գրքերը', 'The headmistress': 'Տնօրենը',
    '“Books! We teach three classes around one stove. Tell Gayane we start on Monday. And could you look in at the post office? The postman is ill.”': '«Գրքե՜ր։ Մի վառարանի շուրջ երեք դասարան ենք պարապում։ Գայանեին ասա՝ երկուշաբթի սկսում ենք։ Մեկ էլ՝ կմտնե՞ս փոստ. փոստատարը հիվանդացել է»։',
    'The postman is ill': 'Փոստատարը հիվանդ է',
    'Go to the post office (ՓՈՍՏ) on November 29 street, the main street of the town, and ask how you can help (press E).': 'Գնա քաղաքի գլխավոր՝ Նոյեմբերի 29-ի փողոցի փոստը (ՓՈՍՏ) և հարցրու, թե ինչով կարող ես օգնել (սեղմիր E)։',
    'E — ask about the letters': 'E — հարցնել նամակների մասին', 'The postmistress': 'Փոստի աշխատակցուհին',
    '“Five letters from the soldiers at the front. Their mothers have been waiting for three weeks. Take them round, please.”': '«Հինգ նամակ է եկել առաջնագծի զինվորներից։ Մայրերը երեք շաբաթ է՝ սպասում են։ Խնդրում եմ, տար, բաժանիր»։',
    'Letters from the front': 'Նամակներ առաջնագծից',
    'Deliver the 5 letters on foot, one to each street. The marker shows the nearest address; the street names are on blue plates.': 'Ոտքով բաժանիր 5 նամակը՝ ամեն փողոցում մեկը։ Նշիչը ցույց է տալիս ամենամոտ հասցեն, փողոցների անունները կապույտ ցուցանակների վրա են։',
    'All five delivered': 'Հինգն էլ տեղ հասան', 'At the last gate a woman reads her letter standing in the snow, then reads it aloud to the whole street.': 'Վերջին դարպասի մոտ մի կին ձյան մեջ կանգնած կարդում է նամակը, հետո բարձրաձայն կարդում է ամբողջ փողոցի համար։',
    'The boys at the stadium': 'Տղաները մարզադաշտում', 'There is shouting from the town stadium. Go and see what the boys are up to (press E).': 'Քաղաքային մարզադաշտից գոռոցներ են լսվում։ Գնա տես՝ ինչ են անում տղաները (սեղմիր E)։',
    'E — talk to the boys': 'E — խոսել տղաների հետ', 'The boys': 'Տղաները',
    '“From Vanadzor? They say nobody runs there, they only stand in queues. One lap, eight flags. Ready?”': '«Վանաձորի՞ց ես։ Ասում են՝ այնտեղ ոչ ոք չի վազում, միայն հերթ են կանգնում։ Մեկ պտույտ, ութ դրոշակ։ Պատրա՞ստ ես»։',
    'One lap in the snow': 'Մեկ պտույտ ձյան վրայով', 'Run round the pitch and touch all 8 flags before the time is up. Hold Shift to run.': 'Վազիր դաշտի շուրջը և դիպչիր բոլոր 8 դրոշակներին, քանի ժամանակը չի սպառվել։ Վազելու համար սեղմած պահիր Shift։',
    'A new record': 'Նոր ռեկորդ', '“Not bad for someone from the city!” They let you take the first penalty.': '«Քաղաքից եկածի համար վատ չէ՛»։ Առաջին տասնմեկմետրանոցը քեզ են վստահում։',
    'Out of breath': 'Շունչդ կտրվեց', 'The boys are laughing. Talk to them to try again.': 'Տղաները ծիծաղում են։ Նորից փորձելու համար խոսիր նրանց հետ։',
    'The salty biscuit': 'Աղի բլիթը',
    'The feast of Saint Sargis is near. The young eat a salty biscuit and go to bed thirsty: whoever brings water in the dream is the one they will marry. Light a candle at Surb Sargis church, east of the main street (press E at the door).': 'Մոտենում է Սուրբ Սարգսի տոնը։ Երիտասարդներն աղի բլիթ են ուտում և ծարավ պառկում քնելու. ով երազում ջուր բերի, նրա հետ էլ կամուսնանան։ Մոմ վառիր Սուրբ Սարգիս եկեղեցում՝ գլխավոր փողոցից արևելք (դռան մոտ սեղմիր E)։',
    'Surb Sargis': 'Սուրբ Սարգիս',
    'An old woman presses a biscuit and two carnations into your hand: “The biscuit is for you. The flowers are for my father, up at the memorial. My legs will not carry me.”': 'Մի տատիկ ափիդ մեջ է դնում աղի բլիթ և երկու մեխակ. «Բլիթը քեզ։ Ծաղիկները հորս համար են՝ վերևի հուշարձանի մոտ։ Ոտքերս այլևս չեն տանում»։',
    'Two carnations': 'Երկու մեխակ',
    'The memorial to the fallen of 1941–45 stands above the main street, a kilometre to the north. Lay the flowers there (press E).': '1941–45 թթ. զոհվածների հուշարձանը գլխավոր փողոցից վեր է, մեկ կիլոմետր հյուսիս։ Ծաղիկները դիր այնտեղ (սեղմիր E)։',
    'E — lay the flowers': 'E — դնել ծաղիկները', 'At the memorial': 'Հուշարձանի մոտ',
    'The snow is quiet here. On the way down somebody’s grandmother stops you and gives you a jar of fig jam “for the road”.': 'Այստեղ լուռ ձյուն է։ Իջնելիս մի տատիկ կանգնեցնում է քեզ և թզի մուրաբայի բանկա է տալիս՝ «ճամփի համար»։',
    'Back to Vanadzor': 'Վերադարձ Վանաձոր', 'It is getting late. Take the bus home from the Noyemberyan bus station, beside the park (press E at the shelter).': 'Արդեն ուշ է։ Այգու մոտի Նոյեմբերյանի ավտոկայանից նստիր տուն գնացող ավտոբուսը (կանգառի ծածկի տակ սեղմիր E)։',
    'Fig jam and tea': 'Թզի մուրաբա և թեյ', 'The lamp is lit, the kettle sings, and Gayane asks about every street of her new town.': 'Լամպը վառ է, թեյնիկը երգում է, իսկ Գայանեն հարցնում է իր նոր քաղաքի ամեն մի փողոցի մասին։',
    'Box of books': 'Գրքերի արկղ', 'Letters delivered': 'Բաժանված նամակ', 'Flags': 'Դրոշակ', 'Carnations': 'Մեխակ', 'Jar of fig jam': 'Թզի մուրաբա',
    'A small town in the north of Tavush, among orchards and oak woods. The villages along the border are under fire.': 'Փոքր քաղաք Տավուշի հյուսիսում՝ այգիների ու կաղնու անտառների մեջ։ Սահմանամերձ գյուղերը կրակի տակ են։',
    'Bus station ': 'Ավտոկայան', 'Buses to Alaverdi, Ijevan and Vanadzor, when there is fuel.': 'Ավտոբուսներ դեպի Ալավերդի, Իջևան և Վանաձոր, երբ վառելիք կա։',
    'Town hall': 'Քաղաքապետարան', 'The list for bread coupons hangs on the door.': 'Հացի կտրոնների ցուցակը փակցված է դռանը։',
    'Post office': 'Փոստ', 'Letters from the front and from abroad. The telephone works in the mornings.': 'Նամակներ առաջնագծից և արտասահմանից։ Հեռախոսն աշխատում է առավոտները։',
    'School No. 2': 'Թիվ 2 դպրոց', 'Each pupil brings a log for the classroom stove.': 'Ամեն աշակերտ դասարանի վառարանի համար մի կտոր փայտ է բերում։',
    'House of services': 'Կենցաղի տուն', 'Kentsaghi tun: tailor, watchmaker, hairdresser. Half the doors are locked.': 'Դերձակ, ժամագործ, վարսավիր։ Դռների կեսը փակ է։',
    'Noyemberyan hospital': 'Նոյեմբերյանի հիվանդանոց', 'The nearest operating theatre to the border villages.': 'Սահմանամերձ գյուղերին ամենամոտ վիրահատարանը։',
    'Kindergarten': 'Մանկապարտեզ', 'Closed until spring: nothing to heat it with.': 'Փակ է մինչև գարուն. տաքացնելու բան չկա։',
    'Surb Sargis Church': 'Սուրբ Սարգիս եկեղեցի', 'The church of Saint Sargis, patron of the young and of lovers.': 'Երիտասարդների և սիրահարների բարեխոս Սուրբ Սարգսի եկեղեցին։',
    'Surb Hovhannes Church': 'Սուրբ Հովհաննես եկեղեցի', 'It stands north-west of the town, on the way to Koghb.': 'Քաղաքից հյուսիս-արևմուտք է՝ Կողբի ճանապարհին։',
    'Town stadium': 'Քաղաքային մարզադաշտ', 'Boys play here all winter, snow or not.': 'Տղաներն ամբողջ ձմեռ այստեղ են խաղում՝ ձյուն լինի, թե չլինի։',
    'Memorial to the fallen': 'Զոհվածների հուշարձան', 'To the people of Noyemberyan who did not return from the war of 1941–45.': 'Ի հիշատակ 1941–45 թթ. պատերազմից չվերադարձած նոյեմբերյանցիների։',
    'Town cemetery': 'Քաղաքի գերեզմանոց', 'Khachkars, iron fences and fresh graves.': 'Խաչքարեր, երկաթե ցանկապատեր և թարմ շիրիմներ։',
    'Bus stop ': 'Ավտոբուսի կանգառ', 'Buses to Alaverdi and Noyemberyan.': 'Ավտոբուսներ դեպի Ալավերդի և Նոյեմբերյան։',
    'November 29 St.': 'Նոյեմբերի 29-ի փ.', 'Yerevanyan St.': 'Երևանյան փ.', 'Virona St.': 'Վիրոնայի փ.', 'Aygegortsneri St.': 'Այգեգործների փ.', 'Barekamutyan St.': 'Բարեկամության փ.', 'Dprotsakanneri St.': 'Դպրոցականների փ.', 'Vahan Teryan St.': 'Վահան Տերյան փ.', 'Hovhannes Shiraz St.': 'Հովհաննես Շիրազ փ.', 'Suvorov St.': 'Սուվորովի փ.', 'Nalbandyan St.': 'Նալբանդյան փ.',

    /* ---------- phone and menu ---------- */
    'Forward and reverse on the right, the steering wheel on the left.': 'Աջում՝ առաջ և հետ, ձախում՝ ղեկը։',
    'Leave full screen': 'Փոքր էկրան', '<b>Full screen on iPhone:</b> Share → Add to Home Screen': '<b>Ամբողջ էկրան iPhone-ում՝</b> Share → Add to Home Screen',
    'Bus to Noyemberyan': 'Ավտոբուս՝ Նոյեմբերյան', 'Bus to Berd': 'Ավտոբուս՝ Բերդ',
    'E — get in the car': 'E — նստել մեքենան', 'Niva': '«Նիվա»', 'Volga': '«Վոլգա»', 'UAZ': 'ՈւԱԶ', 'Zhiguli 2101': '«Ժիգուլի» 2101', 'Zhiguli 2107': '«Ժիգուլի» 2107',
    'Go by bus': 'Գնալ ավտոբուսով',
    'Vanadzor: press “Go by bus”, or walk to the green ring at the bus station.': 'Վանաձոր. սեղմիր «Գնալ ավտոբուսով» կամ մոտեցիր ավտոկայանի կանաչ օղակին։',
    'Shamshadin: press “Go by bus”, or walk to the green ring on the station square in Vanadzor.': 'Շամշադին. սեղմիր «Գնալ ավտոբուսով» կամ մոտեցիր Վանաձորի կայարանի հրապարակի կանաչ օղակին։',
    'Noyemberyan: press “Go by bus”, or walk to the second green ring on the station square in Vanadzor.': 'Նոյեմբերյան. սեղմիր «Գնալ ավտոբուսով» կամ մոտեցիր Վանաձորի կայարանի հրապարակի երկրորդ կանաչ օղակին։',
    /* ---------- Paravakar, a region of its own ---------- */
    'Paravakar (Tavush)': 'Պառավաքար (Տավուշ)', 'E — bus to Paravakar': 'E — ավտոբուս դեպի Պառավաքար', 'Bus to Paravakar': 'Ավտոբուս՝ Պառավաքար', 'Buses to Berd and Paravakar.': 'Ավտոբուսներ դեպի Բերդ և Պառավաքար։',
    'Paravakar: press “Go by bus”, or walk to the green ring on the station square in Vanadzor.': 'Պառավաքար. սեղմիր «Գնալ ավտոբուսով» կամ մոտեցիր Վանաձորի կայարանի հրապարակի կանաչ օղակին։',
    'The bus to Paravakar': 'Պառավաքարի ավտոբուսը',
    'Paravakar is a border village in Tavush, a long way to the east. Take the sack of flour there by bus: it leaves from the stop on the station square (press E there). Or open the map, choose Paravakar and press “Go by bus”.': 'Պառավաքարը սահմանամերձ գյուղ է Տավուշում՝ հեռու արևելքում։ Ալյուրի պարկը տար այնտեղ ավտոբուսով. այն մեկնում է կայարանի հրապարակի կանգառից (այնտեղ սեղմիր E)։ Կամ բացիր քարտեզը, ընտրիր Պառավաքարը և սեղմիր «Գնալ ավտոբուսով»։',
    'Aunt Anahit in Paravakar, a border village in Tavush, has run out of flour. Buy a sack from the flour trader at the market (by the blue barrels). Press E.': 'Անահիտ մորաքույրը՝ Տավուշի սահմանամերձ Պառավաքար գյուղից, ալյուր չունի։ Շուկայում՝ կապույտ տակառների մոտ, ալյուր վաճառողից մի պարկ գնիր։ Սեղմիր E։',
    'Aunt Anahit’s house is near the school (ԴՊՐՈՑ), with a blue gate and a big walnut tree. Press E at the gate.': 'Անահիտ մորաքրոջ տունը դպրոցի (ԴՊՐՈՑ) մոտ է՝ կապույտ դարպասով և մեծ ընկուզենիով։ Դարպասի մոտ սեղմիր E։',
    'Paravakar means “the old woman’s stone”. The rock stands on the west side of the village. Go and see it.': 'Պառավաքար նշանակում է «պառավի քար»։ Ժայռը գյուղի արևմտյան կողմում է։ Գնա և տես։',
    'Climb the hill above the village to the wooden cross on the top. The marker shows the way; it is a long walk up.': 'Բարձրացիր գյուղի վերևի բլուրը՝ մինչև գագաթի փայտե խաչը։ Նշիչը ցույց է տալիս ճանապարհը. վերելքը երկար է։',
    'Paravakar lies below, and beyond it the hills of the border. Somewhere down there the dogs are barking.': 'Ներքևում Պառավաքարն է, իսկ նրանից այն կողմ՝ սահմանի բլուրները։ Ինչ-որ տեղ ներքևում շներ են հաչում։',
    'Home from Paravakar': 'Պառավաքարից տուն',
    'Aunt Anahit has wrapped the persimmons for grandmother. Take the bus back to Vanadzor from the village bus stop (press E at the shelter).': 'Անահիտ մորաքույրը տատիկի համար փաթաթել է արքայանարինջները։ Գյուղի կանգառից նստիր Վանաձոր գնացող ավտոբուսը (կանգառի ծածկի տակ սեղմիր E)։',
    'The persimmons go on the windowsill to ripen, and everyone asks about the village.': 'Արքայանարինջները շարվում են պատուհանագոգին՝ հասունանալու, և բոլորը հարցնում են գյուղի մասին։',
    'The doctor nods: “You came in time.”': 'Բժիշկը գլխով է անում. «Ժամանակին հասցրիք»։',
    'All errands done. Explore Vanadzor, Paravakar and Noyemberyan, and find the 8 cassette tapes. The buses leave from the station square.': 'Բոլոր գործերն արված են։ Շրջիր Վանաձորով, Պառավաքարով և Նոյեմբերյանով, գտիր 8 ձայներիզները։ Ավտոբուսները մեկնում են կայարանի հրապարակից։',
    'Պառավաքար, “the old woman’s stone”: a village of stone houses, vineyards and orchards in Tavush, a few kilometres from the border.': 'Պառավաքար՝ «պառավի քար». քարե տների, խաղողի և մրգատու այգիների գյուղ Տավուշում, սահմանից մի քանի կիլոմետր հեռու։',
    'Buses to Berd, Ijevan and Vanadzor, when there is fuel.': 'Ավտոբուսներ դեպի Բերդ, Իջևան և Վանաձոր, երբ վառելիք կա։',
    'Village office': 'Գրասենյակ', 'Գրասենյակ: the village administration. The list for flour and kerosene hangs on the door.': 'Գյուղի վարչակազմը։ Ալյուրի և նավթի ցուցակը փակցված է դռանը։',
    'Village shop': 'Գյուղի խանութ', 'Matches, salt and soap. Everything else is by barter.': 'Լուցկի, աղ և օճառ։ Մնացածը՝ փոխանակությամբ։',
    'Aunt Anahit’s house': 'Անահիտ մորաքրոջ տունը', 'A blue gate and a big walnut tree.': 'Կապույտ դարպաս և մեծ ընկուզենի։',
    'The hill above Paravakar': 'Պառավաքարի վերևի բլուրը', 'The whole village below, and the hills of the border beyond.': 'Ներքևում ամբողջ գյուղն է, այն կողմ՝ սահմանի բլուրները։',
    'Պառավաքար': 'Պառավաքար',
    'Paravakar reservoir': 'Պառավաքարի ջրամբար', 'The water that feeds the vineyards and orchards in summer. In January it is frozen from shore to shore.': 'Ջուրը, որ ամռանը սնում է խաղողի և մրգատու այգիները։ Հունվարին այն ափից ափ սառած է։',
    'Note here': 'Նշում այստեղ', 'Tap adds: mark': 'Հպումը դնում է՝ նշիչ', 'Tap adds: note': 'Հպումը դնում է՝ նշում', 'Copy notes': 'Պատճենել նշումները', 'Delete all notes': 'Ջնջել բոլոր նշումները',
    'Note {0}': 'Նշում {0}', 'x {0} · z {1}': 'x {0} · z {1}', 'Too many notes': 'Չափազանց շատ նշումներ', 'Delete some first.': 'Նախ ջնջիր մի քանիսը։', 'Copied. Paste it into the chat.': 'Պատճենված է։ Տեղադրիր զրույցի մեջ։', 'Select the text and copy it.': 'Ընտրիր տեքստը և պատճենիր։',
    'Camera distance: {0} m': 'Տեսախցիկի հեռավորությունը՝ {0} մ', 'Camera height in the car: {0}°': 'Տեսախցիկի բարձրությունը մեքենայում՝ {0}°', 'Field of view: {0}°': 'Տեսադաշտ՝ {0}°', 'Look speed: {0}%': 'Հայացքի արագություն՝ {0}%',
    'Car camera: follows the car': 'Մեքենայի տեսախցիկ՝ հետևում է', 'Car camera: free': 'Մեքենայի տեսախցիկ՝ ազատ', 'Reset camera': 'Վերականգնել տեսախցիկը', 'Zoom in': 'Մոտեցնել', 'Zoom out': 'Հեռացնել',
    'Menu': 'Ընտրացանկ', 'Forward': 'Առաջ', 'Reverse': 'Հետ', 'Horn': 'Ազդանշան', 'Car radio': 'Մեքենայի ռադիո', 'Get out': 'Իջնել', 'Use': 'Գործել', 'Press On/Off': 'Սեղմիր Միաց./Անջ.',
    'First-person view': 'Տեսք՝ աչքերից', 'Third-person view': 'Տեսք՝ թիկունքից', 'Full screen': 'Ամբողջ էկրան', 'Erase the saved game? Press again': 'Ջնջե՞լ պահված խաղը։ Նորից սեղմիր',
    'Lowered automatically ({0} fps). Choose it in the menu.': 'Ինքնաբերաբար իջեցվեց ({0} կադր/վ)։ Կարող ես փոխել ընտրացանկում։',
    'Run round the pitch and touch all 8 flags before the time is up. Push the stick past its edge to run.': 'Վազիր դաշտի շուրջը և դիպչիր բոլոր 8 դրոշակներին, քանի ժամանակը չի սպառվել։ Վազելու համար լծակը հրիր եզրից դուրս։',
    '<b>Left thumb</b> walk; push further out to run': '<b>Ձախ բութ մատ</b>՝ քայլել, ավելի հեռու հրելիս՝ վազել',
    '<b>Right thumb</b> drag to look, pinch to zoom': '<b>Աջ բութ մատ</b>՝ քաշել և նայել, երկու մատով՝ մոտեցնել',
    '<b>E</b> use, get in the car · tap the round <b>map</b> or the <b>task</b> to open it': '<b>E</b>՝ գործել, մեքենա նստել · սեղմիր կլոր <b>քարտեզին</b> կամ <b>առաջադրանքին</b>՝ բացելու համար',

    /* ---------- messages ---------- */
    'Stop the car first': 'Նախ կանգնեցրու մեքենան', 'Slow down first': 'Նախ դանդաղեցրու',
    'The tank is full': 'Բաքը լիքն է', 'It costs half of father’s salary.': 'Հայրիկի աշխատավարձի կեսն արժեցավ։',
    'Zhiguli 2106': '«Ժիգուլի» 2106', 'Handbrake': 'Ձեռքի արգելակ', 'W/S drive · A/D steer · Space handbrake · R radio · E get out': 'W/S վարել · A/D թեքվել · Space ձեռքի արգելակ · R ռադիո · E իջնել',
    'Cassette {0}/8': 'Ձայներիզ {0}/8',
    'Bootleg mix — Armenian estrada': 'Ինքնաշեն հավաքածու — հայկական էստրադա', 'Russian rock, copied ten times': 'Ռուսական ռոք՝ տասն անգամ արտագրված', 'Charles Aznavour, side B': 'Շառլ Ազնավուր, Բ երես',
    'Modern Talking, hand-written label': '«Մոդեռն Թոքինգ»՝ ձեռագիր պիտակով', 'Kino — Gruppa krovi': '«Կինո» — «Գրուպա կրովի»', 'Arthur Meschian, live': 'Արթուր Մեսչյան, կենդանի կատարում',
    'All 8 cassettes found': 'Բոլոր 8 ձայներիզները գտնված են', 'The whole courtyard will hear these.': 'Սրանք ամբողջ բակը կլսի։',
    'Time ×20': 'Ժամանակը ×20', 'Normal time': 'Սովորական ժամանակ',
    'Graphics: {0}': 'Գրաֆիկա՝ {0}', 'High': 'բարձր', 'Medium': 'միջին', 'Low': 'ցածր', 'Retro pixels': 'ռետրո պիքսելներ',
    'Press P to change': 'Փոխելու համար սեղմիր P', 'Lowered automatically ({0} fps). Press P to choose.': 'Ինքնաբերաբար իջեցվեց ({0} կադր/վ)։ Ընտրելու համար սեղմիր P։',
    'Winter': 'Ձմեռ', 'Autumn': 'Աշուն', 'Sound on': 'Ձայնը միացված է', 'Sound off': 'Ձայնն անջատված է',
    'Mouse captured': 'Մկնիկը կողպված է', 'Press Esc or L to free the mouse': 'Ազատելու համար սեղմիր Esc կամ L',
    'Mouse free': 'Մկնիկն ազատ է', 'Hold the left button and drag to look': 'Շուրջը նայելու համար սեղմած պահիր ձախ կոճակը և շարժիր',
    'Power cut': 'Լույսն անջատեցին', 'Two hours. Everyone rushes to charge, cook and watch TV.': 'Երկու ժամով։ Բոլորը շտապում են լիցքավորել, ճաշ եփել, հեռուստացույց նայել։',
    'Back to candles and kerosene lamps. Next power at {0}:00.': 'Նորից մոմ ու նավթի լամպ։ Լույսը կտան {0}:00-ին։',
    'Brr!': 'Բռռ՜', 'The Pambak is ice-cold. Use a bridge.': 'Փամբակը սառույցի պես է։ Կամրջով անցիր։',
    'Out of petrol': 'Բենզինը վերջացավ', 'The Zhiguli crawls on fumes. The roadside sellers are on the western highway.': '«Ժիգուլին» հազիվ է շարժվում։ Բենզին վաճառողներն արևմտյան մայրուղու վրա են։',
    'Language: English': 'Լեզուն՝ հայերեն', 'Press G to change': 'Փոխելու համար սեղմիր G',

    /* ---------- radio ---------- */
    'Radio off': 'Ռադիոն անջատված է', 'Press R': 'Սեղմիր R', 'Press R or the power button': 'Սեղմիր R կամ միացման կոճակը', 'On/Off': 'Միաց./Անջ.', 'Add your songs': 'Ավելացնել երգեր', 'Remove': 'Հեռացնել',
    'Radio Kirovakan · FM 101.5': 'Ռադիո Կիրովական · FM 101.5', 'Your cassettes · {0} of {1}': 'Քո ձայներիզները · {0}/{1}',
    'Cassettes removed': 'Ձայներիզները հեռացված են', '1 song added': 'Ավելացավ 1 երգ', '{0} songs added': 'Ավելացավ {0} երգ', 'No audio files found': 'Ձայնային ֆայլ չգտնվեց',
    'Playing on the Zhiguli tape deck': 'Հնչում է «Ժիգուլիի» մագնիտոֆոնով', 'Choose MP3 or other audio files': 'Ընտրիր MP3 կամ այլ ձայնային ֆայլեր',
    'Lori Winter': 'Լոռվա ձմեռ', 'Pambak Kef': 'Փամբակի քեֆ', 'Kirovakan Disco ’91': 'Կիրովական դիսկո ’91', 'Tandzut Night': 'Տանձուտի գիշեր', 'Wedding in Bazum': 'Հարսանիք Բազումում', 'Taxi to Spitak': 'Տաքսի դեպի Սպիտակ', 'Mountains above Lori': 'Լոռվա սարերը', 'Courtyard Love Song': 'Բակի սիրերգ',

    /* ---------- places in the city ---------- */
    'Palace of Culture': 'Մշակույթի պալատ', 'Concerts are cancelled. There is no heating.': 'Համերգները չեղարկված են։ Ջեռուցում չկա։',
    'Hayk Square': 'Հայկի հրապարակ', 'Kirov Square until yesterday. His statue is gone; only the pedestal is left.': 'Մինչև երեկ՝ Կիրովի հրապարակ։ Արձանն այլևս չկա, մնացել է միայն պատվանդանը։',
    'Hotel Gugark': '«Գուգարք» հյուրանոց', 'Half the rooms are taken by refugee families.': 'Սենյակների կեսում փախստական ընտանիքներ են ապրում։',
    'City hall': 'Քաղաքապետարան', 'Kirovakan was renamed Vanadzor in 1992.': '1992-ին Կիրովականը վերանվանվեց Վանաձոր։',
    'Holy Mother of God Church': 'Սուրբ Աստվածածին եկեղեցի', 'Surb Astvatsatsin, built in 1831.': 'Կառուցվել է 1831 թվականին։',
    'Bakery': 'Հացի խանութ', 'Bread by ration coupon. The line starts at 6 a.m.': 'Հացը՝ կտրոններով։ Հերթը սկսվում է առավոտյան վեցից։',
    'Market': 'Շուկա', 'Kiosks, imported chocolate bars, Turkish jeans.': 'Կրպակներ, ներմուծված շոկոլադ, թուրքական ջինսեր։',
    'Railway station': 'Երկաթուղային կայարան', 'Trains to Yerevan and Tbilisi, when they run. Everyone still says “Kirovakan”.': 'Գնացքներ դեպի Երևան և Թբիլիսի, երբ աշխատում են։ Բոլորը դեռ «Կիրովական» են ասում։',
    'Chemical factory': 'Քիմիական գործարան', 'Kirovakan’s giant, with its own thermal power station. Mostly idle since the blockade.': 'Կիրովականի հսկան՝ իր ջերմաէլեկտրակենտրոնով։ Շրջափակումից ի վեր գրեթե կանգնած է։',
    'City park': 'Քաղաքային այգի', 'Half the trees are stumps now: they went into the stoves. The Ferris wheel turns only when the power is on.': 'Ծառերի կեսից կոճղեր են մնացել. վառարաններում են այրվել։ Սատանայի անիվը պտտվում է միայն, երբ լույս կա։',
    'Building 12': '12-րդ շենք', 'Home. Fifth floor, no lift.': 'Տունը։ Հինգերորդ հարկ, վերելակ չկա։',
    'Pharmacy': 'Դեղատուն', 'Most shelves are empty. Aspirin from humanitarian aid.': 'Դարակների մեծ մասը դատարկ է։ Ասպիրինը մարդասիրական օգնությունից է։',
    'Roadside petrol': 'Ճամփեզրի բենզին', 'Petrol sold in glass jars. Nobody asks where it came from.': 'Բենզինը վաճառում են ապակե բանկաներով։ Ոչ ոք չի հարցնում՝ որտեղից է։',
    'ԴՈՒՑ — military town': 'ԴՈՒՑ — զինվորական ավան', 'Sivashakan district. The Soviet 15th Sivash division was disbanded in 1992; the Armenian army took over.': 'Սիվաշական թաղամաս։ Խորհրդային 15-րդ Սիվաշի դիվիզիան լուծարվեց 1992-ին, տեղը զբաղեցրեց հայկական բանակը։',
    'Pambak river': 'Փամբակ գետ', 'Cold, fast and grey.': 'Սառը, արագահոս ու գորշ։',
    'City hospital': 'Քաղաքային հիվանդանոց', 'Operations by generator light. Relatives bring the firewood and the bandages.': 'Վիրահատում են գեներատորի լույսով։ Փայտն ու վիրակապը հարազատներն են բերում։',
    'Unfinished block': 'Անավարտ շենք', 'Homes promised after the earthquake of 7 December 1988. The builders left in 1991; the crane stayed.': '1988-ի դեկտեմբերի 7-ի երկրաշարժից հետո խոստացված բնակարաններ։ Շինարարները գնացին 1991-ին, կռունկը մնաց։',
    'Metal huts meant for one winter after the 1988 earthquake. Five winters on, {0} families are still here.': 'Մետաղե տնակներ՝ 1988-ի երկրաշարժից հետո մեկ ձմռան համար նախատեսված։ Հինգ ձմեռ է անցել, բայց {0} ընտանիք դեռ այստեղ է։',
    'Russian church': 'Ռուսական եկեղեցի', 'Orthodox church of the Nativity of the Blessed Virgin, built in the 1890s. It stands in the Railway Workers’ Park.': 'Սուրբ Աստվածածնի ծննդյան ուղղափառ եկեղեցին՝ կառուցված 1890-ականներին։ Գտնվում է Երկաթուղայինների այգում։',
    'City pond': 'Քաղաքային լճակ', 'Rowing boats in summer, a slide for the children in winter.': 'Ամռանը՝ նավակներ, ձմռանը՝ երեխաների սահադաշտ։',
    'Dimats': 'Դիմաց', '“The other side”: private houses climbing the slope east of the centre.': 'Անունը նշանակում է «դիմացի կողմ». կենտրոնից արևելք՝ լանջն ի վեր շարված սեփական տներ։',
    'Bazum': 'Բազում', 'The northern edge of town, under the Bazum range.': 'Քաղաքի հյուսիսային ծայրը՝ Բազումի լեռնաշղթայի տակ։',
    'Bus stop': 'Ավտոբուսի կանգառ', 'Buses to Ijevan and Berd.': 'Ավտոբուսներ դեպի Իջևան և Բերդ։',

    /* ---------- Paravakar ---------- */
    'Պառավաքար, “the old woman’s stone”: stone houses, vineyards, a church, a school and the kolkhoz farm. About 1,500 people.': '«Պառավի քար». քարե տներ, խաղողի այգիներ, եկեղեցի, դպրոց և կոլխոզի ֆերմա։ Մոտ 1500 բնակիչ։',
    'Village church': 'Գյուղի եկեղեցի', 'A small single-nave stone church with khachkars in the yard.': 'Փոքրիկ միանավ քարե եկեղեցի՝ բակում խաչքարերով։',
    'Paravakar school': 'Պառավաքարի դպրոց', 'Lessons in coats and hats: there is no heating.': 'Դասերն անցնում են վերարկուներով ու գլխարկներով. ջեռուցում չկա։',
    'War memorial': 'Հուշարձան զոհվածներին', 'For the villagers who did not return from the war of 1941–45.': 'Ի հիշատակ 1941–45 թթ. պատերազմից չվերադարձած համագյուղացիների։',
    'Kolkhoz farm': 'Կոլխոզի ֆերմա', 'The collective farm, half abandoned since 1991. The tractor still runs.': 'Կոլտնտեսությունը 1991-ից կիսալքված է։ Տրակտորը դեռ աշխատում է։',
    'Village cemetery': 'Գյուղի գերեզմանոց', 'Khachkars and pines on the slope.': 'Խաչքարեր ու սոճիներ լանջին։',
    'Paravakar, the whole city and the Pambak valley below.': 'Ներքևում Պառավաքարն է, ամբողջ քաղաքը և Փամբակի հովիտը։',
    'Paravakar reservoir': 'Պառավաքարի ջրամբար', 'Water for the vineyards and tobacco fields below the dam. In January the boys fish through the ice.': 'Ջուր՝ ամբարտակից ներքև գտնվող խաղողի այգիների ու ծխախոտի դաշտերի համար։ Հունվարին տղաները սառույցի վրա ձուկ են բռնում։',
    'Vineyards': 'Խաղողի այգիներ', 'Grapes for wine and for every cellar in the village. Pruned and tied down for the winter.': 'Խաղող՝ գինու և գյուղի բոլոր մառանների համար։ Ձմռան համար էտված և կապված։',
    'Border post': 'Սահմանային դիրք', 'Sandbags, a dugout and a watchtower. The frontier runs a few kilometres to the east; the villages of Shamshadin have been under fire since 1991.': 'Ավազապարկեր, բլինդաժ և դիտաշտարակ։ Սահմանը մի քանի կիլոմետր արևելք է. Շամշադինի գյուղերը 1991-ից կրակի տակ են։',
    '“Parav” is an old woman, “kar” a stone: the village takes its name from a rock like this one.': 'Գյուղն իր անունն ստացել է այսպիսի մի ժայռից՝ «պառավ» և «քար»։',

    /* ---------- Shamshadin ---------- */
    'Berd': 'Բերդ', 'Centre of the Shamshadin district. The name means “fortress”.': 'Շամշադինի շրջանի կենտրոնը։ Անունը նշանակում է «ամրոց»։',
    'Bus station': 'Ավտոկայան', 'Buses to Ijevan, Dilijan and Vanadzor, when there is fuel.': 'Ավտոբուսներ դեպի Իջևան, Դիլիջան և Վանաձոր, երբ վառելիք կա։',
    'Ruins of a 10th-century fortress above Berd.': '10-րդ դարի ամրոցի ավերակներ Բերդից վեր։',
    'Tavush river': 'Տավուշ գետ', 'It runs south through Berd.': 'Հոսում է հարավ՝ Բերդի միջով։',
    'Varagavan': 'Վարագավան', 'A village on the terrace above the Tavush valley. Paravakar is its neighbour to the north-east.': 'Գյուղ Տավուշի հովտից վեր՝ դարավանդի վրա։ Հյուսիսարևելքում նրա հարևանը Պառավաքարն է։',
    '“New Varagavank”: a monastery of the 12th–13th centuries in the oak woods above the village.': '12–13-րդ դարերի վանք՝ գյուղի մոտի կաղնու անտառում։',

    /* ---------- streets ---------- */
    'Narekatsi St.': 'Նարեկացու փ.', 'Halabyan St.': 'Հալաբյան փ.', 'Nersisyan St.': 'Ներսիսյան փ.', 'Tigran Mets Ave.': 'Տիգրան Մեծի պող.', 'Isahakyan St.': 'Իսահակյան փ.', 'Zoravar Andranik St.': 'Զոր. Անդրանիկի փ.', 'Lori Ave.': 'Լոռվա խճուղի',
    'Shirakatsi St.': 'Շիրակացու փ.', 'Aghayan St.': 'Աղայան փ.', 'Khorenatsi St.': 'Խորենացու փ.', 'Baghramyan Ave.': 'Բաղրամյանի պող.', 'Tumanyan St.': 'Թումանյան փ.', 'Yerevan highway': 'Երևանի մայրուղի',

    /* ---------- labels for screen readers ---------- */
    'Previous song': 'Նախորդ երգը', 'Radio on or off': 'Միացնել կամ անջատել ռադիոն', 'Next song': 'Հաջորդ երգը', 'Zoom in': 'Մեծացնել', 'Zoom out': 'Փոքրացնել',
  };

  const KEY = 'vanadzor93-lang';
  let lang = 'hy';
  try { if (localStorage.getItem(KEY) === 'en') lang = 'en'; } catch (e) { /* storage off */ }
  const listeners = [];
  VZ.HY = HY;
  VZ.untranslated = new Set(); // for checking: texts asked for in Armenian that have no translation
  VZ.t = (x) => {
    const [s, ...args] = Array.isArray(x) ? x : [x];
    let r = s;
    if (lang === 'hy' && s) { if (Object.prototype.hasOwnProperty.call(HY, s)) r = HY[s]; else VZ.untranslated.add(s); }
    return args.length ? r.replace(/\{(\d)\}/g, (m, i) => (typeof args[i] === 'string' && Object.prototype.hasOwnProperty.call(HY, args[i]) ? VZ.t(args[i]) : args[i])) : r;
  };
  VZ.onLang = (f) => listeners.push(f);
  VZ.getLang = () => lang;
  // Elements marked data-t keep their English markup as the key; data-ta does the same for aria-label.
  function paint() {
    document.documentElement.lang = lang;
    document.title = lang === 'hy' ? 'Վանաձոր ’93' : "Vanadzor '93";
    document.querySelectorAll('[data-t]').forEach((e) => { if (e._en === undefined) e._en = e.innerHTML.trim(); e.innerHTML = VZ.t(e._en); });
    document.querySelectorAll('[data-ta]').forEach((e) => { if (e._ea === undefined) e._ea = e.getAttribute('aria-label'); e.setAttribute('aria-label', VZ.t(e._ea)); });
    document.querySelectorAll('.lang button').forEach((b) => { const on = b.dataset.lang === lang; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
  }
  VZ.setLang = (l) => {
    lang = l === 'en' ? 'en' : 'hy';
    try { localStorage.setItem(KEY, lang); } catch (e) { /* storage off */ }
    paint(); listeners.forEach((f) => f(lang));
  };
  document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); VZ.setLang(b.dataset.lang); b.blur(); }));
  paint();
})();
