// NjangiKwat text in English, French and Cameroonian Pidgin.
// Any key missing in fr/pcm falls back to English.
window.NJ_T = {
en: {
  vice_president: 'Vice-president', secretary: 'Secretary', auditor: 'Auditor', hosting: 'Hosting', hasHosting: 'This njangi has hosting (members add a token for the host)', hostingHint: 'On each round, every member except the beneficiary adds this token. It goes to the beneficiary with the pot, to help with hosting.', hostToken: 'Hosting token per member', tokens: 'Hosting tokens', tokenShort: 'token',
  postMode: 'How posts are given', appointMode: 'The president appoints', electMode: 'Members elect by vote', appointHint: 'Posts are appointed by the president (or vice-president for other posts).', electHint: 'Posts are elected: anyone can propose a member for a post, and it applies when the vote passes.', changePost: 'Change post', proposePost: 'Propose for a post', post: 'Post', customTitle: 'Title used in your group (optional)', customTitlePh: 'e.g. Chief host, Censor', postPowers: 'Treasurer and vice-president handle money; the auditor can confirm as the second person; the secretary runs meetings. A custom title is a name only.', makePresidentConfirm: 'Hand over the presidency? You will become vice-president.',
  tag: 'Save together. Grow together.', out: 'Sign out', home: 'My njangis', round: 'Round', members: 'Members', ledger: 'History', fund: 'Fund & loans', social: 'Social fund', votes: 'Votes', meetings: 'Meetings', dash: 'Dashboard', setup: 'Setup',
  langNext: 'Français',
  signin: 'Sign in', signinHint: 'We send you a sign-in code. No password to remember.', email: 'Email', phone: 'Phone number', sendCode: 'Send code', waCode: 'Send code by WhatsApp', code: 'Code from the message', verify: 'Sign in', useEmail: 'Use email', usePhone: 'Use WhatsApp instead', waNum: 'WhatsApp number', waSent: 'Code sent on WhatsApp. Open the chat from Ayongne Studio.', codeSent: 'Code sent. Check your messages (and spam).',
  profile: 'About you', profileHint: 'Your name is what your group sees. Your WhatsApp number lets officers invite you and remind you.', name: 'Full name', wa: 'WhatsApp number', shareRel: 'Let groups I am in see my payment track record', notifyEmail: 'Email me reminders', notifyPush: 'Phone notifications', save: 'Save',
  notifyOn: 'Turn on reminders on this device', notifyDone: 'Reminders are on for this device', notifyBlocked: 'Notifications are blocked in this browser’s settings.', notifyNo: 'This browser cannot show notifications. On iPhone, add NjangiKwat to your Home Screen first.',
  lock: 'App lock', lockHint: 'Ask for a PIN when the app opens, so nobody using your phone can act in your groups.', pin: 'PIN (4 to 6 digits)', setPin: 'Set PIN', removePin: 'Remove PIN', unlock: 'Unlock', wrongPin: 'Wrong PIN', pinSet: 'PIN set', forgotPin: 'Forgot PIN? Sign out',
  create: 'New njangi', join: 'Join with a code', joinCode: 'Invite code', joinBtn: 'Join', noGroups: 'You are not in a njangi yet. Start one, or join with the code your group shared.',
  gname: 'Njangi name', kind: 'Type', rotation: 'Rotation (fixed order)', bidding: 'Bidding (highest bid takes the pot)', currency: 'Currency', amount: 'Contribution per hand', freq: 'How often', weekly: 'Weekly', biweekly: 'Every 2 weeks', monthly: 'Monthly', start: 'First round date', lateFine: 'Late fine', absFine: 'Absence fine', deposit: 'Deposit to join (0 for none)', socialAmt: 'Social fund contribution per round (0 for none)', reqG: 'Each member needs a guarantor', loans: 'Group fund lends to members', loanRate: 'Loan interest per loan (%)', rules: 'Group rules everyone accepts', rulesPh: 'e.g. Contributions due by 6 pm on the round date. A member who misses two rounds is replaced, and their guarantor covers what is owed.', createBtn: 'Create', cancel: 'Cancel',
  forming: 'Getting ready', active: 'Running', done: 'Cycle complete', cycle: 'Cycle', of: 'of', pot: 'Pot', goesTo: 'goes to', biddingOpen: 'Bidding open',
  invite: 'Invite people', inviteHint: 'Share this code or link in your group chat. People sign in, ask to join, and you approve them.', shareInvite: 'Share invite on WhatsApp', copyLink: 'Copy link', copied: 'Copied', addByPhone: 'Add someone by number', addByPhoneHint: 'They are approved automatically when they sign in with this number.',
  pending: 'Waiting for approval', invited: 'Invited, not signed in yet', approve: 'Approve', remove: 'Remove', leave: 'Leave this njangi',
  hands: 'Hands', handsHint: 'A member with 2 hands pays double and takes 2 pots.',
  checklist: 'Before the draw', ckMembers: 'At least 2 approved members, nobody waiting', ckRules: 'Everyone accepted the current rules', ckGuar: 'Every member has a guarantor who accepted', ckDep: 'Every deposit received',
  drawRandom: 'Draw lots now', drawAgreed: 'Use an agreed order', drawHint: 'The server shuffles the order once, at random, and records it. Nobody, not even the president, can redraw.', drawConfirm: 'Draw the order now? This happens once and cannot be redone.', agreedHint: 'Put the turns in the order the group agreed. Everyone will see that the order was agreed, not drawn.', drawn: 'Order drawn at random on', agreed: 'Order agreed by the group on',
  rulesBanner: 'The group rules changed. Read and accept them to take part.', acceptRules: 'I accept these rules',
  pickG: 'Choose a guarantor: a member who covers you if you default.', choose: 'Choose', gReq: 'asked you to be their guarantor.', accept: 'Accept', decline: 'Decline',
  paid: 'Paid', due: 'Due', late: 'Late', waitOfficer: 'Waiting for an officer to confirm', waitMember: 'Waiting for them to confirm', waitYou: 'Confirm this payment', disputed: 'Disputed',
  iPaid: 'I paid', record: 'Record payment', confirm: 'Confirm', dispute: 'Dispute', void: 'Cancel entry', remind: 'Remind',
  method: 'How', momo: 'MTN MoMo', om: 'Orange Money', cash: 'Cash', bank: 'Bank', other: 'Other', ref: 'Transaction ID (from the MoMo/OM message)', proof: 'Screenshot (optional)', note: 'Note (optional)', send: 'Send', payNow: 'Pay now with MoMo / Orange Money', payPhone: 'Mobile money number', payPrompt: 'Approve the payment on your phone. It is confirmed automatically.',
  reason: 'Reason', reasonDispute: 'What is wrong with this entry?', reasonVoid: 'Why cancel this entry?',
  payout: 'Pot handover', recordPayout: 'Record handover to', approvePayout: 'Approve handover', iReceived: 'I received the pot', unpaidReason: 'Not everyone has paid. Explain why the pot is handed over anyway (the group will see this).',
  recordedBy: 'Recorded by', approvedBy: 'Approved by', waitApprove: 'Waiting for a second person to approve', waitReceive: 'Waiting for the beneficiary to confirm', payoutDone: 'Handed over',
  share: 'Share round on WhatsApp', publicLink: 'Read-only link for members', publicHint: 'Anyone with this link can see the round status without signing in. No phone numbers are shown.', resetLink: 'Make a new link (old one stops working)',
  bids: 'Bids', yourBid: 'Your bid (amount you give up from the pot)', placeBid: 'Place bid', closeBid: 'Close bidding', noBids: 'No bids yet. If nobody bids, the next person in the drawn order takes the pot.',
  newCycle: 'Start next cycle', newCycleHint: 'Everyone has had their turn. Start a new cycle: people can join or leave, then draw again.',
  role: 'Role', president: 'President', treasurer: 'Treasurer', member: 'Member', makeTreasurer: 'Make treasurer', makeMember: 'Make member', makePresident: 'Hand over presidency', guarantor: 'Guarantor', depositPaid: 'Deposit received', depositMark: 'Mark deposit received', rulesNo: 'Has not accepted rules',
  track: 'Track record', payments: 'payments', onTime: 'on time', missed: 'missed', cyclesDone: 'pots received', loansRepaid: 'loans repaid', hidden: 'Not shared',
  fundBal: 'Group fund', fundHint: 'Fines, bids and loan interest collect here.',
  loanList: 'Loans', askLoan: 'Ask for a loan', principal: 'Amount', dueBy: 'Repay by', purpose: 'What for', requested: 'Requested', approved: 'Approved', rejected: 'Rejected', disbursed: 'Given out', repaid: 'Repaid', settled: 'Done', decideYes: 'Approve', decideNo: 'Reject', disburse: 'Mark as given out', gotLoan: 'I received it', repay: 'Record repayment', owes: 'Owes',
  socialBal: 'Social fund', socialHint: 'For deaths, births, illness and other life events. Money going out needs a second person’s approval, and the person helped confirms they received it.', contribute: 'Contribute', requestSupport: 'Request support', forWhom: 'For whom', supportReqs: 'Support given and requested', contributions: 'Contributions', received: 'Received', gotIt: 'I received it',
  newVote: 'Ask the group', question: 'Question', details: 'Details (optional)', days: 'Voting stays open for (days)', yesV: 'Yes', noV: 'No', open: 'Open', passed: 'Passed', failed: 'Failed', closes: 'Closes', yourVote: 'Your vote', voteRule: 'One member, one vote. A question passes as soon as more than half of all members vote yes. After the deadline, the majority wins if at least half of members voted.',
  planMeeting: 'Plan a meeting', host: 'Host', location: 'Place', agenda: 'Agenda', bring: 'I will bring', bringPh: 'e.g. drinks, puff-puff', holdMeeting: 'Record attendance', planned: 'Planned', present: 'Who came?', notes: 'Notes / minutes', absent: 'Absent', finePaid: 'Fine paid', markFinePaid: 'Mark fine paid', nextHost: 'Next host in turn',
  statement: 'Statement', statementOf: 'Statement for', print: 'Print / save as PDF', csv: 'Download spreadsheet (CSV)', report: 'Group report', totals: 'Totals', collected: 'Collected', paidOut: 'Paid out', finesT: 'Fines', onTimeRate: 'On-time payments', outstanding: 'Outstanding now', perMember: 'Per member', turns: 'Pots', contributed: 'Contributed', generated: 'Generated on',
  ledgerHint: 'Every action is recorded here with who did it and when. Nothing can be edited or deleted, only corrected by a new entry.', copyLedger: 'Copy history',
  settings: 'Settings', lockedHint: 'Amount, currency, frequency, type and start date are locked once the order is drawn.', deleteGroup: 'Delete njangi', confirmDel: 'Delete this? This cannot be undone.',
  needsYou: 'Needs you', readOnly: 'Read-only view', updated: 'Last activity', signInToAct: 'Members sign in to confirm payments',
  slowNet: 'Slow connection. Showing what we can; try again in a moment.', offlineSaved: 'You are offline. Saved, and it will be sent when you are back online.', offlineView: 'Offline: showing the last saved copy.', queued: 'action(s) waiting to send', sentQueued: 'Sent the actions saved while offline',
  fineLbl: 'fine', paidOf: 'paid', owed: 'still owed', yes: 'Yes', date: 'Date',
  err: { not_signed_in: 'Please sign in again.', no_profile: 'Save your name first.', not_officer: 'Only the president or treasurer can do that.', not_president: 'Only the president can do that.', not_member: 'You are not an active member of this njangi.', bad_code: 'That invite code does not exist.', not_forming: 'This njangi has already started. New members can join at the next cycle.', bad_phone: 'Check the phone number.', phone_exists: 'Someone with this number is already in the group.', president_stays: 'The president cannot leave or step down. Hand over the presidency first.', bad_role: 'That role change is not possible.', rules_not_accepted: 'Not everyone has accepted the current rules.', need_two: 'You need at least 2 approved members.', pending_members: 'Approve or remove everyone who is waiting first.', guarantors_missing: 'Some members have no accepted guarantor yet.', deposits_missing: 'Some deposits have not been received.', already_drawn: 'The order has already been drawn.', bad_order: 'Each member must appear once per hand.', round_closed: 'This is closed.', already_recorded: 'A payment is already recorded for this member. Confirm or cancel it.', cannot_confirm: 'You cannot confirm this. Someone else has to (never the person who entered it).', not_pending: 'This entry is no longer waiting.', reason_needed: 'Please give a reason.', unpaid_reason_needed: 'Not everyone has paid. Give a reason to hand over anyway.', no_beneficiary: 'Close bidding first.', earlier_round_open: 'Finish the earlier round first.', not_recorded: 'The handover has not been recorded yet.', second_person: 'A different person must approve: not the one who entered it, and not the person receiving.', not_beneficiary: 'Only the person receiving can confirm this.', not_approved: 'This has not been approved yet.', cycle_not_done: 'The cycle is not finished.', not_bidding: 'This is not a bidding njangi.', bidding_closed: 'Bidding is closed.', already_won: 'You already took all your pots this cycle.', bad_bid: 'Bids go from 0 up to half the pot.', loans_off: 'Loans are switched off for this njangi.', bad_date: 'Check the date or number of days.', bad_guarantor: 'Choose another active member.', not_guarantor: 'You are not their guarantor.', fund_too_low: 'The fund is too small for this.', not_disbursed: 'This loan has not been given out yet.', locked_after_draw: 'That setting is locked once the order is drawn.', cannot_delete_started: 'A njangi that has started cannot be deleted.', bad_status: 'Not possible.', bad_hands: 'Hands go from 1 to 5.', vote_closed: 'This vote is closed.', bad_member: 'Choose an active member.', payments_off: 'Mobile money payments are not switched on yet.', elected_posts: 'In this njangi, posts are elected. Propose the change as a vote.', appointed_posts: 'In this njangi, the president appoints posts.' }
},
fr: {
  vice_president: 'Vice-président', secretary: 'Secrétaire', auditor: 'Commissaire aux comptes', hosting: 'Réception', hasHosting: 'Cette njangi a une réception (chaque membre ajoute une contribution pour l’hôte)', hostingHint: 'À chaque tour, chaque membre sauf le bénéficiaire ajoute cette contribution. Elle va au bénéficiaire avec la cagnotte, pour la réception.', hostToken: 'Contribution de réception par membre', tokens: 'Contributions de réception', tokenShort: 'réception',
  postMode: 'Attribution des postes', appointMode: 'Le président nomme', electMode: 'Les membres élisent par vote', appointHint: 'Les postes sont nommés par le président (ou le vice-président pour les autres postes).', electHint: 'Les postes sont élus : chacun peut proposer un membre, et le changement s’applique quand le vote est adopté.', changePost: 'Changer de poste', proposePost: 'Proposer pour un poste', post: 'Poste', customTitle: 'Titre utilisé dans votre groupe (facultatif)', customTitlePh: 'ex. Chef du protocole, Censeur', postPowers: 'Le trésorier et le vice-président gèrent l’argent ; le commissaire peut confirmer en deuxième personne ; le secrétaire gère les réunions. Un titre personnalisé n’est qu’un nom.', makePresidentConfirm: 'Passer la présidence ? Tu deviendras vice-président.',
  tag: 'Épargnons ensemble, grandissons ensemble.', out: 'Se déconnecter', home: 'Mes njangis', round: 'Tour', members: 'Membres', ledger: 'Historique', fund: 'Caisse & prêts', social: 'Caisse sociale', votes: 'Votes', meetings: 'Réunions', dash: 'Tableau de bord', setup: 'Réglages',
  langNext: 'Pidgin',
  signin: 'Connexion', signinHint: 'On t’envoie un code de connexion. Aucun mot de passe à retenir.', email: 'E-mail', phone: 'Numéro de téléphone', sendCode: 'Envoyer le code', waCode: 'Recevoir le code par WhatsApp', code: 'Code reçu', verify: 'Se connecter', useEmail: 'Utiliser l’e-mail', usePhone: 'Utiliser WhatsApp', waNum: 'Numéro WhatsApp', waSent: 'Code envoyé sur WhatsApp. Ouvre la discussion « Ayongne Studio ».', codeSent: 'Code envoyé. Regarde tes messages (et les spams).',
  profile: 'À propos de toi', profileHint: 'Ton groupe voit ton nom. Ton numéro WhatsApp permet aux responsables de t’inviter et de te rappeler.', name: 'Nom complet', wa: 'Numéro WhatsApp', shareRel: 'Montrer mon historique de paiements aux groupes dont je suis membre', notifyEmail: 'M’envoyer les rappels par e-mail', notifyPush: 'Notifications sur le téléphone', save: 'Enregistrer',
  notifyOn: 'Activer les rappels sur cet appareil', notifyDone: 'Les rappels sont activés sur cet appareil', notifyBlocked: 'Les notifications sont bloquées dans les réglages du navigateur.', notifyNo: 'Ce navigateur ne peut pas afficher de notifications. Sur iPhone, ajoute d’abord NjangiKwat à l’écran d’accueil.',
  lock: 'Verrouillage', lockHint: 'Demander un code PIN à l’ouverture, pour que personne d’autre sur ton téléphone n’agisse dans tes groupes.', pin: 'PIN (4 à 6 chiffres)', setPin: 'Définir le PIN', removePin: 'Retirer le PIN', unlock: 'Déverrouiller', wrongPin: 'PIN incorrect', pinSet: 'PIN défini', forgotPin: 'PIN oublié ? Se déconnecter',
  create: 'Nouvelle njangi', join: 'Rejoindre avec un code', joinCode: 'Code d’invitation', joinBtn: 'Rejoindre', noGroups: 'Tu n’es dans aucune njangi. Crée-en une, ou rejoins-en une avec le code partagé par ton groupe.',
  gname: 'Nom de la njangi', kind: 'Type', rotation: 'Tour fixe', bidding: 'Aux enchères (la plus forte offre prend la cagnotte)', currency: 'Monnaie', amount: 'Cotisation par main', freq: 'Fréquence', weekly: 'Chaque semaine', biweekly: 'Toutes les 2 semaines', monthly: 'Chaque mois', start: 'Date du premier tour', lateFine: 'Amende de retard', absFine: 'Amende d’absence', deposit: 'Caution d’entrée (0 si aucune)', socialAmt: 'Cotisation à la caisse sociale par tour (0 si aucune)', reqG: 'Chaque membre doit avoir un garant', loans: 'La caisse prête aux membres', loanRate: 'Intérêt par prêt (%)', rules: 'Règlement accepté par tous', rulesPh: 'ex. Cotisation avant 18 h le jour du tour. Un membre qui rate deux tours est remplacé et son garant paie ce qui est dû.', createBtn: 'Créer', cancel: 'Annuler',
  forming: 'En préparation', active: 'En cours', done: 'Cycle terminé', cycle: 'Cycle', of: 'sur', pot: 'Cagnotte', goesTo: 'va à', biddingOpen: 'Enchères ouvertes',
  invite: 'Inviter', inviteHint: 'Partage ce code ou ce lien dans le groupe. Les gens se connectent, demandent à rejoindre, et tu les acceptes.', shareInvite: 'Partager l’invitation sur WhatsApp', copyLink: 'Copier le lien', copied: 'Copié', addByPhone: 'Ajouter quelqu’un par son numéro', addByPhoneHint: 'Il est accepté automatiquement quand il se connecte avec ce numéro.',
  pending: 'En attente d’acceptation', invited: 'Invité, pas encore connecté', approve: 'Accepter', remove: 'Retirer', leave: 'Quitter cette njangi',
  hands: 'Mains', handsHint: 'Un membre avec 2 mains cotise le double et bouffe 2 fois.',
  checklist: 'Avant le tirage', ckMembers: 'Au moins 2 membres acceptés, personne en attente', ckRules: 'Tout le monde a accepté le règlement actuel', ckGuar: 'Chaque membre a un garant qui a accepté', ckDep: 'Toutes les cautions reçues',
  drawRandom: 'Tirer au sort maintenant', drawAgreed: 'Utiliser un ordre convenu', drawHint: 'Le serveur mélange l’ordre une seule fois, au hasard, et l’enregistre. Personne, pas même le président, ne peut refaire le tirage.', drawConfirm: 'Tirer l’ordre maintenant ? Cela se fait une seule fois.', agreedHint: 'Place les tours dans l’ordre convenu. Tout le monde verra que l’ordre a été convenu, pas tiré.', drawn: 'Ordre tiré au sort le', agreed: 'Ordre convenu par le groupe le',
  rulesBanner: 'Le règlement a changé. Lis-le et accepte-le pour participer.', acceptRules: 'J’accepte ce règlement',
  pickG: 'Choisis un garant : un membre qui paie pour toi si tu fais défaut.', choose: 'Choisir', gReq: 'te demande d’être son garant.', accept: 'Accepter', decline: 'Refuser',
  paid: 'Payé', due: 'À payer', late: 'En retard', waitOfficer: 'En attente de confirmation par un responsable', waitMember: 'En attente de sa confirmation', waitYou: 'Confirme ce paiement', disputed: 'Contesté',
  iPaid: 'J’ai payé', record: 'Enregistrer un paiement', confirm: 'Confirmer', dispute: 'Contester', void: 'Annuler l’entrée', remind: 'Rappeler',
  method: 'Moyen', momo: 'MTN MoMo', om: 'Orange Money', cash: 'Espèces', bank: 'Banque', other: 'Autre', ref: 'ID de transaction (dans le SMS MoMo/OM)', proof: 'Capture d’écran (facultatif)', note: 'Note (facultatif)', send: 'Envoyer', payNow: 'Payer maintenant par MoMo / Orange Money', payPhone: 'Numéro mobile money', payPrompt: 'Valide le paiement sur ton téléphone. Il sera confirmé automatiquement.',
  reason: 'Raison', reasonDispute: 'Qu’est-ce qui ne va pas ?', reasonVoid: 'Pourquoi annuler cette entrée ?',
  payout: 'Remise de la cagnotte', recordPayout: 'Enregistrer la remise à', approvePayout: 'Approuver la remise', iReceived: 'J’ai reçu la cagnotte', unpaidReason: 'Tout le monde n’a pas payé. Explique pourquoi la cagnotte est remise quand même (le groupe le verra).',
  recordedBy: 'Enregistré par', approvedBy: 'Approuvé par', waitApprove: 'En attente d’approbation par une deuxième personne', waitReceive: 'En attente de confirmation du bénéficiaire', payoutDone: 'Remise faite',
  share: 'Partager le tour sur WhatsApp', publicLink: 'Lien en lecture seule pour les membres', publicHint: 'Toute personne avec ce lien voit l’état du tour sans se connecter. Aucun numéro n’est affiché.', resetLink: 'Créer un nouveau lien (l’ancien ne marchera plus)',
  bids: 'Enchères', yourBid: 'Ton offre (montant que tu laisses de la cagnotte)', placeBid: 'Faire une offre', closeBid: 'Clôturer les enchères', noBids: 'Pas encore d’offre. Sans offre, le suivant dans l’ordre tiré prend la cagnotte.',
  newCycle: 'Lancer le cycle suivant', newCycleHint: 'Tout le monde a bouffé. Lance un nouveau cycle : on peut entrer ou sortir, puis on refait le tirage.',
  role: 'Rôle', president: 'Président', treasurer: 'Trésorier', member: 'Membre', makeTreasurer: 'Nommer trésorier', makeMember: 'Remettre membre', makePresident: 'Passer la présidence', guarantor: 'Garant', depositPaid: 'Caution reçue', depositMark: 'Marquer la caution reçue', rulesNo: 'Règlement pas encore accepté',
  track: 'Historique', payments: 'paiements', onTime: 'à l’heure', missed: 'manqués', cyclesDone: 'cagnottes reçues', loansRepaid: 'prêts remboursés', hidden: 'Non partagé',
  fundBal: 'Caisse du groupe', fundHint: 'Les amendes, les enchères et les intérêts y sont versés.',
  loanList: 'Prêts', askLoan: 'Demander un prêt', principal: 'Montant', dueBy: 'Rembourser avant le', purpose: 'Pour quoi', requested: 'Demandé', approved: 'Approuvé', rejected: 'Refusé', disbursed: 'Versé', repaid: 'Remboursé', settled: 'Fait', decideYes: 'Approuver', decideNo: 'Refuser', disburse: 'Marquer comme versé', gotLoan: 'Je l’ai reçu', repay: 'Enregistrer un remboursement', owes: 'Doit',
  socialBal: 'Caisse sociale', socialHint: 'Pour les décès, naissances, maladies et autres événements. Chaque sortie d’argent doit être approuvée par une deuxième personne, et le bénéficiaire confirme la réception.', contribute: 'Cotiser', requestSupport: 'Demander une aide', forWhom: 'Pour qui', supportReqs: 'Aides données et demandées', contributions: 'Cotisations', received: 'Reçu', gotIt: 'Je l’ai reçu',
  newVote: 'Consulter le groupe', question: 'Question', details: 'Détails (facultatif)', days: 'Vote ouvert pendant (jours)', yesV: 'Oui', noV: 'Non', open: 'Ouvert', passed: 'Adopté', failed: 'Rejeté', closes: 'Clôture', yourVote: 'Ton vote', voteRule: 'Un membre, une voix. La question est adoptée dès que plus de la moitié des membres votent oui. Après la date limite, la majorité l’emporte si au moins la moitié des membres a voté.',
  planMeeting: 'Planifier une réunion', host: 'Hôte', location: 'Lieu', agenda: 'Ordre du jour', bring: 'J’apporte', bringPh: 'ex. boissons, beignets', holdMeeting: 'Faire l’appel', planned: 'Prévue', present: 'Qui était là ?', notes: 'Notes / compte rendu', absent: 'Absents', finePaid: 'Amende payée', markFinePaid: 'Marquer l’amende payée', nextHost: 'Prochain hôte',
  statement: 'Relevé', statementOf: 'Relevé de', print: 'Imprimer / enregistrer en PDF', csv: 'Télécharger le tableau (CSV)', report: 'Rapport du groupe', totals: 'Totaux', collected: 'Collecté', paidOut: 'Remis', finesT: 'Amendes', onTimeRate: 'Paiements à l’heure', outstanding: 'Restant dû', perMember: 'Par membre', turns: 'Cagnottes', contributed: 'Cotisé', generated: 'Généré le',
  ledgerHint: 'Chaque action est enregistrée ici avec son auteur et l’heure. Rien ne peut être modifié ni supprimé, seulement corrigé par une nouvelle entrée.', copyLedger: 'Copier l’historique',
  settings: 'Paramètres', lockedHint: 'Montant, monnaie, fréquence, type et date de début sont bloqués après le tirage.', deleteGroup: 'Supprimer la njangi', confirmDel: 'Supprimer ? Impossible de revenir en arrière.',
  needsYou: 'À faire', readOnly: 'Lecture seule', updated: 'Dernière activité', signInToAct: 'Les membres se connectent pour confirmer les paiements',
  slowNet: 'Connexion lente. On affiche ce qu’on peut ; réessaie dans un instant.', offlineSaved: 'Tu es hors ligne. C’est enregistré et ce sera envoyé dès le retour de la connexion.', offlineView: 'Hors ligne : dernière copie enregistrée.', queued: 'action(s) en attente d’envoi', sentQueued: 'Actions hors ligne envoyées',
  fineLbl: 'amende', paidOf: 'payé', owed: 'restant', yes: 'Oui', date: 'Date',
  err: { not_officer: 'Seul le président ou le trésorier peut faire ça.', not_president: 'Seul le président peut faire ça.', not_member: 'Tu n’es pas membre actif de cette njangi.', bad_code: 'Ce code d’invitation n’existe pas.', not_forming: 'Cette njangi a déjà commencé. On peut entrer au prochain cycle.', cannot_confirm: 'Tu ne peux pas confirmer ceci. Une autre personne doit le faire (jamais celle qui l’a saisi).', second_person: 'Une autre personne doit approuver : ni celle qui a saisi, ni le bénéficiaire.', reason_needed: 'Donne une raison.', fund_too_low: 'La caisse est trop petite pour ça.', vote_closed: 'Ce vote est clos.', rules_not_accepted: 'Tout le monde n’a pas accepté le règlement actuel.', already_drawn: 'L’ordre a déjà été tiré.', unpaid_reason_needed: 'Tout le monde n’a pas payé. Donne une raison pour remettre quand même.', bad_hands: 'De 1 à 5 mains.', payments_off: 'Le paiement mobile money n’est pas encore activé.', elected_posts: 'Dans cette njangi, les postes sont élus. Propose le changement par un vote.', appointed_posts: 'Dans cette njangi, le président nomme les postes.' }
},
pcm: {
  vice_president: 'Vice-president', secretary: 'Secretary', auditor: 'Auditor', hosting: 'Hosting', hasHosting: 'Dis njangi get hosting (membas add small token for the host)', hostingHint: 'Every turn, every memba wey no di chop add dis token. E go to the person wey chop with the pot, for help am host.', hostToken: 'Hosting token for every memba', tokens: 'Hosting token dem', tokenShort: 'token',
  postMode: 'How dem di give post', appointMode: 'President di choose', electMode: 'Membas di vote', appointHint: 'Na president di give post (or vice-president for other post dem).', electHint: 'Na vote di give post: anybody fit propose memba, and e go apply wen vote pass.', changePost: 'Change post', proposePost: 'Propose for post', post: 'Post', customTitle: 'Name wey una di use (if you want)', customTitlePh: 'e.g. Chief host, Censor', postPowers: 'Treasurer and vice-president di handle money; auditor fit confirm as second person; secretary di run meeting. Custom name na only name.', makePresidentConfirm: 'Give president? You go become vice-president.',
  tag: 'We save together, we grow together.', out: 'Komot', home: 'Ma njangi dem', round: 'Turn', members: 'Membas', ledger: 'Wetin don happen', fund: 'Kesh box & loan', social: 'Social kesh', votes: 'Vote', meetings: 'Meeting', dash: 'Ova-view', setup: 'Settings',
  langNext: 'English',
  signin: 'Enter', signinHint: 'We go send you code for enter. You no need password.', email: 'Email', phone: 'Phone numba', sendCode: 'Send code', waCode: 'Send code for WhatsApp', code: 'Code wey you receive', verify: 'Enter', useEmail: 'Use email', usePhone: 'Use WhatsApp', waNum: 'WhatsApp numba', waSent: 'We don send code for WhatsApp. Open the chat from Ayongne Studio.', codeSent: 'We don send code. Check ya message dem (and spam).',
  profile: 'Abaut you', profileHint: 'Ya group go see ya name. Ya WhatsApp numba go help bigman dem invite you and remind you.', name: 'Ya full name', wa: 'WhatsApp numba', shareRel: 'Make my groups fit see how I di pay', notifyEmail: 'Send me reminder for email', notifyPush: 'Notification for phone', save: 'Save',
  notifyOn: 'On reminder for dis phone', notifyDone: 'Reminder don on for dis phone', notifyBlocked: 'Notification dem block for dis browser settings.', notifyNo: 'Dis browser no fit show notification. For iPhone, put NjangiKwat for Home Screen first.',
  lock: 'Lock app', lockHint: 'Ask PIN wen app open, so nobody wey take ya phone go fit do anything for ya group.', pin: 'PIN (4 reach 6 numba)', setPin: 'Put PIN', removePin: 'Comot PIN', unlock: 'Open', wrongPin: 'PIN no correct', pinSet: 'PIN don set', forgotPin: 'You forget PIN? Komot',
  create: 'New njangi', join: 'Join with code', joinCode: 'Invite code', joinBtn: 'Join', noGroups: 'You never dey for any njangi. Start one, or join with code wey ya group share.',
  gname: 'Njangi name', kind: 'Which kain', rotation: 'Turn by turn (fixed order)', bidding: 'Bidding (who bid pass, take pot)', currency: 'Money', amount: 'Contribution for one hand', freq: 'How often', weekly: 'Every week', biweekly: 'Every 2 week', monthly: 'Every month', start: 'Date for first turn', lateFine: 'Fine for late', absFine: 'Fine for absent', deposit: 'Deposit for enter (0 if no get)', socialAmt: 'Social kesh for every turn (0 if no get)', reqG: 'Every memba must get guarantor', loans: 'Kesh box fit borrow membas', loanRate: 'Interest for every loan (%)', rules: 'Law dem wey everybody accept', rulesPh: 'e.g. Pay before 6 o’clock for turn day. Who miss two turn, dem go change am, and ye guarantor go pay wetin e owe.', createBtn: 'Create', cancel: 'Leave am',
  forming: 'Di prepare', active: 'Di run', done: 'Cycle don finish', cycle: 'Cycle', of: 'for', pot: 'Pot', goesTo: 'go to', biddingOpen: 'Bidding don open',
  invite: 'Invite people', inviteHint: 'Share dis code or link for ya group chat. People go enter, ask for join, and you go accept dem.', shareInvite: 'Share invite for WhatsApp', copyLink: 'Copy link', copied: 'E don copy', addByPhone: 'Add person with ye numba', addByPhoneHint: 'E go enter straight wen e use dis numba for enter.',
  pending: 'Di wait for accept', invited: 'Dem invite am, e never enter', approve: 'Accept', remove: 'Comot am', leave: 'Comot for dis njangi',
  hands: 'Hand', handsHint: 'Memba wey get 2 hand go pay double and chop 2 pot.',
  checklist: 'Before we draw', ckMembers: 'Minimum 2 membas, nobody di wait', ckRules: 'Everybody don accept the law dem', ckGuar: 'Every memba get guarantor wey accept', ckDep: 'All deposit don enter',
  drawRandom: 'Draw lot now', drawAgreed: 'Use order wey we agree', drawHint: 'Server go shake the order one time, anyhow, and e go write am. Nobody, even president, no fit draw again.', drawConfirm: 'Draw the order now? E go happen only one time.', agreedHint: 'Arrange the turn dem how the group agree. Everybody go see say na agree una agree, no be draw.', drawn: 'Dem draw order anyhow for', agreed: 'Group agree order for',
  rulesBanner: 'Law dem don change. Read am and accept am before you continue.', acceptRules: 'I accept dis law dem',
  pickG: 'Choose guarantor: memba wey go pay for you if you fail.', choose: 'Choose', gReq: 'ask you make you be ye guarantor.', accept: 'Accept', decline: 'Refuse',
  paid: 'E don pay', due: 'E never pay', late: 'E don late', waitOfficer: 'Di wait for bigman confirm', waitMember: 'Di wait for am confirm', waitYou: 'Confirm dis payment', disputed: 'Palaver dey',
  iPaid: 'I don pay', record: 'Write payment', confirm: 'Confirm', dispute: 'Na lie', void: 'Cancel am', remind: 'Remind',
  method: 'How', momo: 'MTN MoMo', om: 'Orange Money', cash: 'Cash', bank: 'Bank', other: 'Other', ref: 'Transaction ID (for MoMo/OM message)', proof: 'Screenshot (if you want)', note: 'Note (if you want)', send: 'Send', payNow: 'Pay now with MoMo / Orange Money', payPhone: 'Mobile money numba', payPrompt: 'Accept the payment for ya phone. E go confirm by imself.',
  reason: 'Why', reasonDispute: 'Wetin no correct for dis one?', reasonVoid: 'Why you di cancel am?',
  payout: 'Give pot', recordPayout: 'Write say pot don go to', approvePayout: 'Approve am', iReceived: 'I don receive pot', unpaidReason: 'No be everybody don pay. Talk why una di give pot like dat (group go see am).',
  recordedBy: 'Na who write am:', approvedBy: 'Na who approve am:', waitApprove: 'Di wait for second person approve', waitReceive: 'Di wait for the person wey chop confirm', payoutDone: 'E don chop',
  share: 'Share turn for WhatsApp', publicLink: 'Link for membas look only', publicHint: 'Anybody wey get dis link fit see how the turn di go without enter. Phone numba no di show.', resetLink: 'Make new link (old one go stop)',
  bids: 'Bid dem', yourBid: 'Ya bid (wetin you leave from pot)', placeBid: 'Bid', closeBid: 'Close bidding', noBids: 'Nobody never bid. If nobody bid, next person for draw order go chop.',
  newCycle: 'Start next cycle', newCycleHint: 'Everybody don chop. Start new cycle: people fit enter or comot, then una draw again.',
  role: 'Work', president: 'President', treasurer: 'Treasurer', member: 'Memba', makeTreasurer: 'Make am treasurer', makeMember: 'Make am memba', makePresident: 'Give am president', guarantor: 'Guarantor', depositPaid: 'Deposit don enter', depositMark: 'Write say deposit don enter', rulesNo: 'E never accept law',
  track: 'How e di pay', payments: 'payment', onTime: 'for time', missed: 'e miss', cyclesDone: 'pot wey e chop', loansRepaid: 'loan wey e don pay back', hidden: 'E no share am',
  fundBal: 'Kesh box', fundHint: 'Fine, bid and loan interest di enter here.',
  loanList: 'Loan dem', askLoan: 'Ask for loan', principal: 'How much', dueBy: 'Pay back before', purpose: 'For wetin', requested: 'E don ask', approved: 'Dem approve', rejected: 'Dem refuse', disbursed: 'E don collect', repaid: 'E don pay back', settled: 'E don finish', decideYes: 'Approve', decideNo: 'Refuse', disburse: 'Write say e don collect', gotLoan: 'I don receive am', repay: 'Write payback', owes: 'E still owe',
  socialBal: 'Social kesh', socialHint: 'For die, born pikin, sick and other things for life. Every kesh wey comot must get second person approve, and the person wey dem help go confirm say e receive.', contribute: 'Contribute', requestSupport: 'Ask for help', forWhom: 'For who', supportReqs: 'Help wey dem don give and ask', contributions: 'Contribution dem', received: 'E don receive', gotIt: 'I don receive am',
  newVote: 'Ask the group', question: 'Question', details: 'More talk (if you want)', days: 'Vote go open for (days)', yesV: 'Yes', noV: 'No', open: 'E dey open', passed: 'E pass', failed: 'E fail', closes: 'E go close', yourVote: 'Ya vote', voteRule: 'One memba, one vote. Question pass wen pass half of all membas vote yes. After time don reach, majority win if minimum half of membas vote.',
  planMeeting: 'Plan meeting', host: 'Host', location: 'Place', agenda: 'Wetin we go talk', bring: 'I go bring', bringPh: 'e.g. drink, puff-puff', holdMeeting: 'Mark who come', planned: 'Dem plan am', present: 'Who come?', notes: 'Note dem', absent: 'Who no come', finePaid: 'Fine don pay', markFinePaid: 'Write say fine don pay', nextHost: 'Next host for line',
  statement: 'Statement', statementOf: 'Statement for', print: 'Print / save as PDF', csv: 'Download table (CSV)', report: 'Group report', totals: 'Total', collected: 'Wetin enter', paidOut: 'Wetin comot', finesT: 'Fine dem', onTimeRate: 'Payment for time', outstanding: 'Wetin people still owe', perMember: 'For every memba', turns: 'Pot', contributed: 'E don contribute', generated: 'Made for',
  ledgerHint: 'Everything wey happen dey here, who do am and wen. Nobody fit change or delete am, only correct am with new one.', copyLedger: 'Copy history',
  settings: 'Settings', lockedHint: 'Amount, money, how often, kain and start date no fit change after draw.', deleteGroup: 'Delete njangi', confirmDel: 'Delete am? You no go fit bring am back.',
  needsYou: 'E need you', readOnly: 'Look only', updated: 'Last thing wey happen', signInToAct: 'Membas go enter for confirm payment',
  slowNet: 'Network slow. We show wetin we fit; try again small time.', offlineSaved: 'Network no dey. We don keep am, e go send wen network come back.', offlineView: 'Network no dey: na the last copy wey we keep.', queued: 'thing(s) di wait for send', sentQueued: 'We don send the things wey you do without network',
  fineLbl: 'fine', paidOf: 'don pay', owed: 'still owe', yes: 'Yes', date: 'Date',
  err: { not_officer: 'Na only president or treasurer fit do dat.', not_president: 'Na only president fit do dat.', not_member: 'You no be memba for dis njangi.', bad_code: 'Dis invite code no dey.', cannot_confirm: 'You no fit confirm dis one. Another person must do am (no be the person wey write am).', second_person: 'Another person must approve: no be the one wey write am, no be the one wey di receive.', reason_needed: 'Talk why.', fund_too_low: 'Kesh for box no reach.', vote_closed: 'Dis vote don close.', not_forming: 'Dis njangi don start. New people fit enter for next cycle.' }
}
};

/* history sentences: {a}=who did it */
window.NJ_LED = {
en: { group_created: '{a} created the njangi', member_invited: '{a} invited {name}', invite_claimed: '{name} signed in and took their invited seat', join_requested: '{name} asked to join', member_approved: '{a} approved {name}', member_removed: '{a} removed {name}', role_changed: '{a} made {name} {role}', hands_changed: '{a} gave {name} {hands} hand(s)', rules_accepted: '{a} accepted rules v{version}', rules_changed: '{a} changed the rules', group_updated: '{a} changed settings', share_link_reset: '{a} reset the read-only link', guarantor_requested: '{a} asked {guarantor_name} to be guarantor', guarantor_accepted: '{a} agreed to guarantee {name}', guarantor_declined: '{a} declined to guarantee {name}', deposit_received: '{a} marked {name}’s deposit received', deposit_unmarked: '{a} unmarked {name}’s deposit', draw_random: '{a} drew the order at random: {order}', draw_agreed: '{a} set the agreed order: {order}', payment_claimed: '{a} says they paid round {round} ({method}{ref})', payment_recorded: '{a} recorded {name}’s payment for round {round} ({method}{ref})', payment_confirmed: '{a} confirmed {name}’s payment', payment_disputed: '{a} disputed {name}’s payment: “{reason}”', payment_voided: '{a} cancelled {name}’s payment entry: “{reason}”', payment_provider_confirmed: 'Mobile money confirmed {name}’s payment ({reference})', payout_recorded: '{a} recorded the round {round} pot ({amount}) for {to}{why}', payout_approved: '{a} approved the round {round} handover to {to}', payout_received: '{name} confirmed receiving the round {round} pot ({amount})', cycle_completed: 'Cycle {cycle} complete', cycle_started: '{a} started cycle {cycle}', bid_placed: '{name} bid {amount} for round {round}', bidding_closed: '{a} closed bidding for round {round}: {winner} wins with {bid}', meeting_planned: '{a} planned a meeting on {date}', meeting_recorded: '{a} recorded attendance for {date}', absence_fine_paid: '{a} marked {name}’s absence fine paid', loan_requested: '{name} asked for a loan of {principal}', loan_approved: '{a} approved {name}’s loan of {principal}', loan_rejected: '{a} rejected {name}’s loan of {principal}', loan_disbursed: '{a} gave out {name}’s loan of {principal}', loan_received: '{name} confirmed receiving their loan', loan_repayment_recorded: '{a} recorded a repayment of {amount} by {name}', loan_repayment_confirmed: '{a} confirmed {name}’s repayment', loan_repaid: '{name} repaid their loan in full', social_in_recorded: '{a} recorded a social fund contribution of {amount} by {name}', social_in_confirmed: '{a} confirmed {name}’s social fund contribution', social_out_requested: '{a} asked for {amount} of support for {name}: “{reason}”', social_out_approved: '{a} approved {amount} of support for {name}', social_out_rejected: '{a} rejected support for {name}', social_out_received: '{name} confirmed receiving {amount} of support', vote_opened: '{a} asked the group: “{question}”', vote_passed: 'Vote passed ({yes} yes, {no} no): “{question}”', vote_failed: 'Vote failed ({yes} yes, {no} no): “{question}”', group_deleted: '{a} deleted the njangi', post_proposed: '{a} proposed {name} as {role} ({days} days to vote)', post_not_applied: 'Vote passed but the post could not be applied for {name}' },
fr: { group_created: '{a} a créé la njangi', member_invited: '{a} a invité {name}', invite_claimed: '{name} s’est connecté et a pris sa place', join_requested: '{name} a demandé à rejoindre', member_approved: '{a} a accepté {name}', member_removed: '{a} a retiré {name}', role_changed: '{a} a nommé {name} {role}', hands_changed: '{a} a donné {hands} main(s) à {name}', rules_accepted: '{a} a accepté le règlement v{version}', rules_changed: '{a} a modifié le règlement', group_updated: '{a} a modifié les paramètres', draw_random: '{a} a tiré l’ordre au sort : {order}', draw_agreed: '{a} a fixé l’ordre convenu : {order}', payment_claimed: '{a} dit avoir payé le tour {round} ({method}{ref})', payment_recorded: '{a} a enregistré le paiement de {name} pour le tour {round} ({method}{ref})', payment_confirmed: '{a} a confirmé le paiement de {name}', payment_disputed: '{a} conteste le paiement de {name} : « {reason} »', payment_voided: '{a} a annulé l’entrée de {name} : « {reason} »', payout_recorded: '{a} a enregistré la cagnotte du tour {round} ({amount}) pour {to}{why}', payout_approved: '{a} a approuvé la remise du tour {round} à {to}', payout_received: '{name} confirme avoir reçu la cagnotte du tour {round} ({amount})', social_out_requested: '{a} demande une aide de {amount} pour {name} : « {reason} »', social_out_approved: '{a} a approuvé une aide de {amount} pour {name}', social_out_received: '{name} confirme avoir reçu une aide de {amount}', vote_opened: '{a} consulte le groupe : « {question} »', vote_passed: 'Vote adopté ({yes} oui, {no} non) : « {question} »', vote_failed: 'Vote rejeté ({yes} oui, {no} non) : « {question} »', post_proposed: '{a} propose {name} comme {role} ({days} jours de vote)' },
pcm: { group_created: '{a} start the njangi', join_requested: '{name} ask for join', member_approved: '{a} accept {name}', draw_random: '{a} draw the order anyhow: {order}', payment_claimed: '{a} talk say e don pay turn {round} ({method}{ref})', payment_recorded: '{a} write say {name} don pay turn {round} ({method}{ref})', payment_confirmed: '{a} confirm say {name} don pay', payment_disputed: '{a} talk say {name} ye payment get palaver: “{reason}”', payout_recorded: '{a} write say turn {round} pot ({amount}) go to {to}{why}', payout_approved: '{a} approve say turn {round} pot go to {to}', payout_received: '{name} confirm say e don receive turn {round} pot ({amount})', vote_opened: '{a} ask the group: “{question}”', vote_passed: 'Vote pass ({yes} yes, {no} no): “{question}”', vote_failed: 'Vote fail ({yes} yes, {no} no): “{question}”' }
};

/* ───────────── 009: loans per period, minutes, votes that change things, terms ───────────── */
Object.assign(window.NJ_T.en, {
  graceDays: 'Days before a late fine', voteKeysHint: 'Fines and loan rules are locked once the njangi starts. Change them with a vote (see “Change a money rule”).',
  joinMode: 'Who lets new members in', joinOfficer: 'The officers', joinVote: 'The whole group, by vote',
  loanHow: 'Interest is a % of what is still owed, charged on every contribution deadline (same rhythm as contributions). Repayments pay interest and fees first, then the loan amount.',
  loanRateP: 'Loan interest (% each period)', loanLate: 'Late fee per deadline after the due date', loanCap: 'Loan limit (× what the member has contributed, 0 = none)',
  loanCapHint: 'Example: limit 3 and a member who has contributed 50,000 can borrow up to 150,000. A member can have one loan at a time.',
  loanGuar: 'Every loan needs a guarantor who accepts', loanGuarHint: 'Your guarantor must accept before the loan can be approved.',
  per_weekly: 'a week', per_biweekly: 'every 2 weeks', per_monthly: 'a month', noCap: 'no limit', daysWord: 'days', flatRate: 'once (old loan)',
  loanTerms: 'Interest: {rate} on what you still owe, charged on each contribution deadline until you have repaid. Late fee after your due date: {late} per deadline.',
  loanRulesNow: 'Loan rules: {rate} on what is still owed · late fee {late} · limit {cap}', yourLimit: 'Your limit',
  waitGuarantor: 'Waiting for guarantor', gDeclined: 'Guarantor declined', loanGReq: 'asks you to guarantee a loan of', loanGConfirm: 'As guarantor, you agree to answer for this loan if it is not repaid. Accept?',
  loanInterest: 'Interest so far', loanLateFees: 'Late fees', repaidSoFar: 'Repaid', stillOwed: 'Still owed', chargeList: 'Interest and fees',
  nextInterest: 'Next interest: {amount} on {date} (if not repaid before)',
  shareOut: 'Share out the fund', shareOuts: 'Shares from the fund', shareOutHint: 'Propose to share money from the fund (interest, fines) between active members. The group votes; each member then confirms they received their share.',
  shareBasis: 'Split by', basis_hands: 'hands', basis_contributions: 'what each has contributed', shareWaiting: 'Your share from the fund is ready:',
  changeRule: 'Change a money rule', changeRuleHint: 'Once the njangi has started, fines and loan rules change only if the group votes yes. New loans use the new rate; existing loans keep theirs.',
  rule: 'Rule', newValue: 'New value', proposeVote: 'Propose to the group', settingChange: 'Change', nowIs: 'Now',
  k_loan_rate: 'Loan interest', k_loan_late_fine: 'Loan late fee', k_loan_cap: 'Loan limit', k_late_fine: 'Late contribution fine', k_late_grace_days: 'Days before late fine', k_absence_fine: 'Absence fine',
  replace: 'Replace', replaceHint: 'If this member leaves, a new person can take their seat and their turn. Settle what they owe or are owed first. The group votes; the new person then joins with the invite code using this phone number.',
  newMember: 'New member’s name', replaceV: 'Replace', swapTurn: 'Swap turns', swapV: 'Swap turns',
  swapHint: 'Ask the group to swap your next turn with {name}’s (for an emergency). {name} must vote yes too.', swapNeeds: '{name} must vote yes for the swap to happen.',
  welcomeV: 'Welcome', shareV: 'Share out', pendingVote: 'Waiting for the group to vote you in…', byVote: 'Group vote',
  minutes: 'Minutes', min_draft: 'Draft', min_signed: 'Signed, waiting for approval', min_adopted: 'Adopted', decisions: 'Decisions', actionItems: 'Action items',
  writeMinutes: 'Write minutes', signMinutes: 'Sign minutes', approveMinutes: 'Approve minutes', signedBy: 'Signed by',
  signConfirm: 'Once signed, the minutes can no longer be changed. Members then approve them. Sign now?',
  actionsPh: 'Buy chairs | Tre | 2027-01-10', actionsHint: 'One per line: task | who | date (YYYY-MM-DD). Who and date are optional.',
  privateMark: 'Private to members of {g}. Viewed by {who} on {date}. Sharing it outside the group is the sharer’s responsibility.',
  termsT: 'Terms of use', privacyT: 'Privacy notice', back: 'Back', legalUpdated: 'Last updated: December 2026',
  termsAgree: 'I agree to the Terms of use and the Privacy notice', termsGateT: 'Before you continue',
  termsGate: 'Please read and accept the Terms of use and the Privacy notice. They explain that NjangiKwat keeps your group’s records, never holds your money, and that records are private to your group.',
  termsAccept: 'I accept',
  legal: {
    terms: [
      ['What NjangiKwat is', 'NjangiKwat is a record-keeping tool made by Ayongne Studio for savings groups (njangi, tontine). It helps members keep a shared, confirmed history of contributions, payouts, loans, fines, votes and meetings. Ayongne Studio does not hold, lend, collect or move anyone’s money, and is not a bank or a microfinance institution.'],
      ['Your group’s rules', 'Each group sets its own rules: amounts, dates, fines, loan interest and who holds posts. Ayongne Studio does not set or enforce these rules and is not a party to agreements between members, including loans and guarantees.'],
      ['Your account', 'Use your real name and a phone number you control. Keep your sign-in codes and PIN to yourself. You are responsible for what is done with your account.'],
      ['Records and confirmations', 'Money entries are confirmed by two people and the history cannot be edited or deleted. If something was entered by mistake, it is corrected by a new entry that everyone can see.'],
      ['Privacy of group records', 'Group records are for the members of that group. If you share screenshots, statements or minutes outside the group, you do so on your own responsibility. Do not use NjangiKwat records to shame, threaten or harass anyone.'],
      ['Disputes', 'Disagreements are settled between members, under the group’s rules. NjangiKwat shows who entered and who confirmed each record, which can help, but Ayongne Studio does not decide disputes.'],
      ['Availability', 'We work to keep NjangiKwat available and correct, but it is provided as it is, without a guarantee that it will always work without interruption or error. Keep your own copy of important records (statements can be printed or downloaded).'],
      ['Misuse', 'We may suspend accounts or groups used for fraud, harassment or anything illegal.'],
      ['Changes and contact', 'We may update these terms; the date above shows the latest version. Questions: admin@ayongnestudio.com.']
    ],
    privacy: [
      ['What we collect', 'Your name, phone number and email address; the records of the groups you belong to (contributions, payouts, loans, fines, votes, meetings); your language and notification choices; and, if you turn on notifications, a technical address for your device.'],
      ['Why', 'To sign you in, to show your groups their shared records, to send reminders you asked for, and to keep the history trustworthy.'],
      ['Who can see it', 'Members of a group see that group’s records, including members’ names. A group’s read-only link shows first names with an initial, amounts and dates, never phone numbers. Your track record is shared with other groups only if you switch that on.'],
      ['Services we use', 'Data is stored by our hosting provider (Supabase) and may be kept on servers outside Cameroon. Sign-in emails are sent through Brevo and WhatsApp codes through Twilio. They receive only what they need to deliver the message.'],
      ['How long', 'Group history is kept for as long as the group exists, because members rely on it and it cannot be edited. You can ask us to delete your account; records you are part of stay in your group’s history, linked to your name.'],
      ['Your choices', 'You can correct your name and phone number in your profile, turn notifications off, and ask us for a copy of your data or to delete your account at admin@ayongnestudio.com.'],
      ['We never', 'Sell your data, or use your group records for advertising.']
    ]
  }
});
Object.assign(window.NJ_T.en.err, {
  needs_vote: 'Once the njangi has started, this rule changes only by a group vote. Use “Change a money rule”.', approval_by_vote: 'In this njangi, new members are let in by a group vote.',
  guarantor_needed: 'Choose a guarantor.', guarantor_pending: 'The guarantor has not accepted yet.', over_cap: 'This is above the loan limit for this member.',
  loan_open: 'You already have a loan in progress. Repay it first.', open_loan: 'This member still has a loan in progress.', no_turn: 'Both members need a turn still to come.',
  other_must_agree: 'The other member must vote yes.', minutes_locked: 'These minutes are signed and can no longer be changed.', not_held: 'Hold the meeting first.',
  not_signed: 'The minutes must be signed first.', bad_setting: 'That rule cannot be changed this way.', vote_open: 'A share-out vote is already open.',
  nothing_to_share: 'There is nothing to share between members yet.', bad_name: 'Enter a name.', removed_before: 'You were removed from this group. Ask an officer.',
  not_active: 'The njangi must have started for this.', bad_actions: 'Too many action items.', bad_amount: 'Check the amount.'
});
Object.assign(window.NJ_T.fr, {
  graceDays: 'Jours avant l’amende de retard', voteKeysHint: 'Les amendes et règles de prêt sont verrouillées dès que la njangi commence. On les change par un vote (« Changer une règle d’argent »).',
  joinMode: 'Qui accepte les nouveaux membres', joinOfficer: 'Le bureau', joinVote: 'Tout le groupe, par vote',
  loanHow: 'L’intérêt est un % de ce qui reste dû, compté à chaque échéance de cotisation (même rythme que les cotisations). Les remboursements paient d’abord intérêts et frais, puis le montant prêté.',
  loanRateP: 'Intérêt du prêt (% par période)', loanLate: 'Frais de retard par échéance après la date due', loanCap: 'Plafond de prêt (× ce que le membre a cotisé, 0 = aucun)',
  loanCapHint: 'Exemple : plafond 3 et un membre qui a cotisé 50 000 peut emprunter jusqu’à 150 000. Un seul prêt à la fois par membre.',
  loanGuar: 'Chaque prêt demande un garant qui accepte', loanGuarHint: 'Ton garant doit accepter avant que le prêt puisse être approuvé.',
  per_weekly: 'par semaine', per_biweekly: 'toutes les 2 semaines', per_monthly: 'par mois', noCap: 'sans plafond', daysWord: 'jours', flatRate: 'une fois (ancien prêt)',
  loanTerms: 'Intérêt : {rate} sur ce que tu dois encore, compté à chaque échéance de cotisation jusqu’au remboursement. Après ta date due : {late} de frais par échéance.',
  loanRulesNow: 'Règles de prêt : {rate} sur ce qui reste dû · frais de retard {late} · plafond {cap}', yourLimit: 'Ton plafond',
  waitGuarantor: 'En attente du garant', gDeclined: 'Le garant a refusé', loanGReq: 'te demande de garantir un prêt de', loanGConfirm: 'Comme garant, tu acceptes de répondre de ce prêt s’il n’est pas remboursé. Accepter ?',
  loanInterest: 'Intérêts à ce jour', loanLateFees: 'Frais de retard', repaidSoFar: 'Remboursé', stillOwed: 'Reste dû', chargeList: 'Intérêts et frais',
  nextInterest: 'Prochain intérêt : {amount} le {date} (sauf remboursement avant)',
  shareOut: 'Partager la caisse', shareOuts: 'Parts de la caisse', shareOutHint: 'Propose de partager l’argent de la caisse (intérêts, amendes) entre les membres actifs. Le groupe vote ; chacun confirme ensuite avoir reçu sa part.',
  shareBasis: 'Partager selon', basis_hands: 'les mains', basis_contributions: 'ce que chacun a cotisé', shareWaiting: 'Ta part de la caisse est prête :',
  changeRule: 'Changer une règle d’argent', changeRuleHint: 'Une fois la njangi commencée, les amendes et règles de prêt ne changent que si le groupe vote oui. Les nouveaux prêts suivent le nouveau taux ; les prêts en cours gardent le leur.',
  rule: 'Règle', newValue: 'Nouvelle valeur', proposeVote: 'Proposer au groupe', settingChange: 'Changer', nowIs: 'Actuellement',
  k_loan_rate: 'Intérêt du prêt', k_loan_late_fine: 'Frais de retard du prêt', k_loan_cap: 'Plafond de prêt', k_late_fine: 'Amende de retard de cotisation', k_late_grace_days: 'Jours avant l’amende', k_absence_fine: 'Amende d’absence',
  replace: 'Remplacer', replaceHint: 'Si ce membre part, une nouvelle personne peut prendre sa place et son tour. Réglez d’abord ce qu’il doit ou ce qu’on lui doit. Le groupe vote ; la nouvelle personne entre ensuite avec le code d’invitation et ce numéro.',
  newMember: 'Nom du nouveau membre', replaceV: 'Remplacer', swapTurn: 'Échanger les tours', swapV: 'Échanger les tours',
  swapHint: 'Demande au groupe d’échanger ton prochain tour avec celui de {name} (en cas d’urgence). {name} doit aussi voter oui.', swapNeeds: '{name} doit voter oui pour que l’échange se fasse.',
  welcomeV: 'Accueillir', shareV: 'Partager', pendingVote: 'En attente du vote du groupe…', byVote: 'Vote du groupe',
  minutes: 'Procès-verbal', min_draft: 'Brouillon', min_signed: 'Signé, en attente d’approbation', min_adopted: 'Adopté', decisions: 'Décisions', actionItems: 'Tâches',
  writeMinutes: 'Rédiger le PV', signMinutes: 'Signer le PV', approveMinutes: 'Approuver le PV', signedBy: 'Signé par',
  signConfirm: 'Une fois signé, le PV ne peut plus être modifié. Les membres l’approuvent ensuite. Signer maintenant ?',
  actionsPh: 'Acheter des chaises | Tre | 2027-01-10', actionsHint: 'Une par ligne : tâche | qui | date (AAAA-MM-JJ). Qui et date sont facultatifs.',
  privateMark: 'Réservé aux membres de {g}. Consulté par {who} le {date}. Le partager hors du groupe engage la responsabilité de celui qui le partage.',
  termsT: 'Conditions d’utilisation', privacyT: 'Confidentialité', back: 'Retour', legalUpdated: 'Dernière mise à jour : décembre 2026',
  termsAgree: 'J’accepte les Conditions d’utilisation et la politique de Confidentialité', termsGateT: 'Avant de continuer',
  termsGate: 'Lis et accepte les Conditions d’utilisation et la politique de Confidentialité. Elles expliquent que NjangiKwat tient les registres de ton groupe, ne garde jamais ton argent, et que ces registres sont réservés au groupe.',
  termsAccept: 'J’accepte',
  legal: {
    terms: [
      ['Ce qu’est NjangiKwat', 'NjangiKwat est un outil de tenue de registres créé par Ayongne Studio pour les groupes d’épargne (njangi, tontine). Il aide les membres à garder un historique partagé et confirmé des cotisations, remises, prêts, amendes, votes et réunions. Ayongne Studio ne garde, ne prête, ne collecte ni ne transfère l’argent de personne, et n’est ni une banque ni un établissement de microfinance.'],
      ['Les règles de ton groupe', 'Chaque groupe fixe ses propres règles : montants, dates, amendes, intérêts et postes. Ayongne Studio ne fixe ni n’applique ces règles et n’est pas partie aux accords entre membres, y compris les prêts et garanties.'],
      ['Ton compte', 'Utilise ton vrai nom et un numéro que tu contrôles. Garde pour toi tes codes de connexion et ton code PIN. Tu es responsable de ce qui est fait avec ton compte.'],
      ['Registres et confirmations', 'Les opérations d’argent sont confirmées par deux personnes et l’historique ne peut être ni modifié ni effacé. Une erreur se corrige par une nouvelle opération visible par tous.'],
      ['Confidentialité des registres', 'Les registres d’un groupe sont réservés à ses membres. Si tu partages des captures, relevés ou PV hors du groupe, tu le fais sous ta propre responsabilité. N’utilise pas les registres de NjangiKwat pour humilier, menacer ou harceler qui que ce soit.'],
      ['Litiges', 'Les désaccords se règlent entre membres, selon les règles du groupe. NjangiKwat montre qui a saisi et qui a confirmé chaque opération, ce qui peut aider, mais Ayongne Studio ne tranche pas les litiges.'],
      ['Disponibilité', 'Nous faisons notre possible pour que NjangiKwat reste disponible et exact, mais il est fourni tel quel, sans garantie de fonctionnement sans interruption ni erreur. Garde ta propre copie des registres importants (les relevés peuvent être imprimés ou téléchargés).'],
      ['Abus', 'Nous pouvons suspendre les comptes ou groupes utilisés pour la fraude, le harcèlement ou toute activité illégale.'],
      ['Modifications et contact', 'Nous pouvons mettre à jour ces conditions ; la date ci-dessus indique la dernière version. Questions : admin@ayongnestudio.com.']
    ],
    privacy: [
      ['Ce que nous collectons', 'Ton nom, ton numéro de téléphone et ton e-mail ; les registres des groupes dont tu fais partie (cotisations, remises, prêts, amendes, votes, réunions) ; ta langue et tes choix de notifications ; et, si tu actives les notifications, une adresse technique de ton appareil.'],
      ['Pourquoi', 'Pour te connecter, montrer à tes groupes leurs registres partagés, envoyer les rappels demandés et garder un historique fiable.'],
      ['Qui peut voir', 'Les membres d’un groupe voient ses registres, y compris les noms des membres. Le lien en lecture seule montre les prénoms avec une initiale, les montants et les dates, jamais les numéros. Ton historique de fiabilité n’est partagé avec d’autres groupes que si tu l’actives.'],
      ['Services utilisés', 'Les données sont stockées par notre hébergeur (Supabase), parfois sur des serveurs hors du Cameroun. Les e-mails de connexion passent par Brevo et les codes WhatsApp par Twilio. Ils ne reçoivent que ce qu’il faut pour livrer le message.'],
      ['Durée', 'L’historique d’un groupe est gardé tant que le groupe existe, car les membres en dépendent et il ne peut pas être modifié. Tu peux demander la suppression de ton compte ; les opérations auxquelles tu as pris part restent dans l’historique du groupe, liées à ton nom.'],
      ['Tes choix', 'Tu peux corriger ton nom et ton numéro dans ton profil, couper les notifications, et nous demander une copie de tes données ou la suppression de ton compte à admin@ayongnestudio.com.'],
      ['Jamais', 'Nous ne vendons pas tes données et n’utilisons pas les registres des groupes pour la publicité.']
    ]
  }
});
Object.assign(window.NJ_T.fr.err, {
  needs_vote: 'Une fois la njangi commencée, cette règle ne change que par un vote du groupe. Utilise « Changer une règle d’argent ».', approval_by_vote: 'Dans cette njangi, les nouveaux membres entrent par un vote du groupe.',
  guarantor_needed: 'Choisis un garant.', guarantor_pending: 'Le garant n’a pas encore accepté.', over_cap: 'C’est au-dessus du plafond de prêt de ce membre.',
  loan_open: 'Tu as déjà un prêt en cours. Rembourse-le d’abord.', open_loan: 'Ce membre a encore un prêt en cours.', no_turn: 'Les deux membres doivent avoir un tour encore à venir.',
  other_must_agree: 'L’autre membre doit voter oui.', minutes_locked: 'Ce PV est signé et ne peut plus être modifié.', not_held: 'Tiens d’abord la réunion.',
  not_signed: 'Le PV doit d’abord être signé.', bad_setting: 'Cette règle ne se change pas ainsi.', vote_open: 'Un vote de partage est déjà ouvert.',
  nothing_to_share: 'Il n’y a encore rien à partager.', bad_name: 'Écris un nom.', removed_before: 'Tu as été retiré de ce groupe. Demande au bureau.',
  not_active: 'La njangi doit avoir commencé.', bad_actions: 'Trop de tâches.', bad_amount: 'Vérifie le montant.', bad_date: 'Vérifie la date ou le nombre de jours.', loans_off: 'Les prêts sont désactivés pour cette njangi.'
});
Object.assign(window.NJ_T.pcm, {
  graceDays: 'Days before late fine', joinMode: 'Who di accept new people', joinOfficer: 'Di officers', joinVote: 'Everybody, by vote',
  loanRateP: 'Loan interest (% each time)', per_weekly: 'every week', per_biweekly: 'every 2 week', per_monthly: 'every month', noCap: 'no limit',
  loanTerms: 'Interest: {rate} for wetin you still owe, e go count for every contribution day until you pay finish. After your due date: {late} late fee every time.',
  waitGuarantor: 'Di wait guarantor', loanGReq: 'beg you make you stand guarantor for loan of', loanInterest: 'Interest so far', stillOwed: 'Wetin remain', repaidSoFar: 'Don pay',
  nextInterest: 'Next interest: {amount} for {date} (if you no pay before)', shareOut: 'Share di box money', shareWaiting: 'Your share from di box don ready:',
  changeRule: 'Change money rule', proposeVote: 'Put am for vote', replace: 'Change person', swapTurn: 'Exchange turn', swapNeeds: '{name} must vote yes before e go happen.',
  pendingVote: 'Di wait make group vote you enter…', byVote: 'Group vote', minutes: 'Minutes', decisions: 'Wetin we decide', actionItems: 'Work wey person go do',
  writeMinutes: 'Write minutes', signMinutes: 'Sign minutes', approveMinutes: 'Agree minutes', min_draft: 'Draft', min_signed: 'Don sign, di wait make people agree', min_adopted: 'Everybody don agree',
  termsGateT: 'Before you continue', termsAccept: 'I agree', termsAgree: 'I agree with di Terms of use and di Privacy notice', back: 'Back'
});
Object.assign(window.NJ_T.pcm.err, {
  needs_vote: 'As njangi don start, na only group vote fit change dis rule.', loan_open: 'You get loan wey you never pay finish.', guarantor_pending: 'Guarantor never agree.',
  over_cap: 'Dis one pass di loan limit.', minutes_locked: 'Dis minutes don sign, nobody fit change am again.'
});
Object.assign(window.NJ_LED.en, {
  loan_guarantor_accepted: '{guarantor} agreed to guarantor {name}’s loan', loan_guarantor_declined: '{guarantor} declined to guarantor {name}’s loan',
  setting_proposed: '{a} proposed changing {key} to {value}', setting_changed: 'By vote, {key} is now {value}',
  replacement_proposed: '{a} proposed replacing {name} with {new_name}', member_replaced: 'By vote, {new_name} takes {name}’s seat and turn',
  swap_proposed: '{a} proposed swapping turns with {other}', turns_swapped: 'By vote, {name} and {other} swapped turns',
  share_out_proposed: '{a} proposed sharing out {amount} from the fund', share_out_done: 'By vote, {amount} from the fund was shared between members', share_received: '{name} confirmed receiving their share of {amount}',
  vote_not_applied: 'The vote passed but could not be applied: “{question}”', minutes_saved: '{a} updated the minutes of {date}', minutes_signed: '{a} signed the minutes of {date}',
  minutes_approved: '{name} approved the minutes of {date}', minutes_adopted: 'The minutes of {date} were adopted ({approvals} of {members})',
  loan_repayment_confirmed: '{a} confirmed {name}’s repayment'
});
Object.assign(window.NJ_LED.fr, {
  loan_guarantor_accepted: '{guarantor} a accepté de garantir le prêt de {name}', loan_guarantor_declined: '{guarantor} a refusé de garantir le prêt de {name}',
  setting_proposed: '{a} propose de changer {key} à {value}', setting_changed: 'Par vote, {key} vaut maintenant {value}',
  replacement_proposed: '{a} propose de remplacer {name} par {new_name}', member_replaced: 'Par vote, {new_name} prend la place et le tour de {name}',
  swap_proposed: '{a} propose d’échanger son tour avec {other}', turns_swapped: 'Par vote, {name} et {other} ont échangé leurs tours',
  share_out_proposed: '{a} propose de partager {amount} de la caisse', share_out_done: 'Par vote, {amount} de la caisse ont été partagés', share_received: '{name} a confirmé avoir reçu sa part de {amount}',
  vote_not_applied: 'Le vote est passé mais n’a pas pu s’appliquer : « {question} »', minutes_saved: '{a} a mis à jour le PV du {date}', minutes_signed: '{a} a signé le PV du {date}',
  minutes_approved: '{name} a approuvé le PV du {date}', minutes_adopted: 'Le PV du {date} a été adopté ({approvals} sur {members})'
});

Object.assign(window.NJ_T.en, { wmPrivate: 'Private' }); Object.assign(window.NJ_T.fr, { wmPrivate: 'Privé' }); Object.assign(window.NJ_T.pcm, { wmPrivate: 'Private' });

/* ───────────── 010: savings ───────────── */
Object.assign(window.NJ_T.en, {
  savings: 'Savings', savingsOn: 'Members save (savings pot that loans come from)', mySavings: 'My savings', allSavings: 'All savings', cashBox: 'Cash in the box',
  savingsHint: 'Save any amount, any time. Two people confirm each saving. Loans are given from this money; at the year-end share-out everyone gets their savings back plus a share of what the group earned, by amount × time saved.',
  saveBtn: 'Save', withdrawBtn: 'Withdraw savings', savShare: 'Year-end share-out', balances: 'Savings per member', savingsEntries: 'Savings history',
  saved: 'Saved', withdrawn: 'Withdrawn', waitVote: 'Waiting for the vote', toHand: 'Approved, to hand over', handedOver: 'Handed over',
  withdrawHint: 'The group votes on withdrawals. Not possible while you have a loan in progress or guarantee someone’s loan.',
  savShareHint: 'Everyone gets their savings back, and what the group earned (loan interest, fines) is shared by amount × time saved: money saved earlier earns more. All loans must be repaid first. The group votes.',
  earnedForGroup: 'Earned for the group', savBack: 'Savings back', earnShare: 'Share of earnings', earnedWord: 'earned',
  savBackWaiting: 'Your savings are being returned:', withdrawV: 'Withdraw savings', savShareV: 'Year-end share-out',
  loanCap: 'Loan limit (× the borrower’s own savings, or what they have contributed if savings are off; 0 = none)', loanCapHint: 'Example: limit 3 and a member who has saved 50,000 can borrow up to 150,000. A member can have one loan at a time.'
});
Object.assign(window.NJ_T.en.err, {
  savings_off: 'Savings are switched off for this njangi.', over_savings: 'That is more than the savings available.', guarantee_open: 'You guarantee a loan that is not repaid yet.',
  withdrawal_open: 'You already have a withdrawal waiting.', loans_out: 'All loans must be repaid before the share-out.', savings_left: 'This member still has savings. They must be withdrawn first.'
});
Object.assign(window.NJ_T.fr, {
  savings: 'Épargne', savingsOn: 'Les membres épargnent (caisse d’épargne qui sert aux prêts)', mySavings: 'Mon épargne', allSavings: 'Toute l’épargne', cashBox: 'Argent en caisse',
  savingsHint: 'Épargne le montant que tu veux, quand tu veux. Deux personnes confirment chaque dépôt. Les prêts sortent de cet argent ; au partage de fin d’année, chacun récupère son épargne plus une part des gains du groupe, selon montant × durée.',
  saveBtn: 'Épargner', withdrawBtn: 'Retirer de l’épargne', savShare: 'Partage de fin d’année', balances: 'Épargne par membre', savingsEntries: 'Historique de l’épargne',
  saved: 'Épargné', withdrawn: 'Retiré', waitVote: 'En attente du vote', toHand: 'Approuvé, à remettre', handedOver: 'Remis',
  withdrawHint: 'Le groupe vote les retraits. Impossible si tu as un prêt en cours ou si tu garantis le prêt de quelqu’un.',
  savShareHint: 'Chacun récupère son épargne, et ce que le groupe a gagné (intérêts, amendes) est partagé selon montant × durée : l’argent épargné plus tôt rapporte plus. Tous les prêts doivent être remboursés avant. Le groupe vote.',
  earnedForGroup: 'Gagné par le groupe', savBack: 'Épargne rendue', earnShare: 'Part des gains', earnedWord: 'de gains',
  savBackWaiting: 'Ton épargne te revient :', withdrawV: 'Retrait d’épargne', savShareV: 'Partage de fin d’année',
  loanCap: 'Plafond de prêt (× l’épargne de l’emprunteur, ou ce qu’il a cotisé si l’épargne est désactivée ; 0 = aucun)', loanCapHint: 'Exemple : plafond 3 et un membre qui a épargné 50 000 peut emprunter jusqu’à 150 000. Un seul prêt à la fois par membre.'
});
Object.assign(window.NJ_T.fr.err, {
  savings_off: 'L’épargne est désactivée pour cette njangi.', over_savings: 'C’est plus que l’épargne disponible.', guarantee_open: 'Tu garantis un prêt pas encore remboursé.',
  withdrawal_open: 'Tu as déjà un retrait en attente.', loans_out: 'Tous les prêts doivent être remboursés avant le partage.', savings_left: 'Ce membre a encore de l’épargne. Elle doit être retirée d’abord.'
});
Object.assign(window.NJ_T.pcm, {
  savings: 'Savings', mySavings: 'My savings', allSavings: 'All savings', cashBox: 'Moni for box', saveBtn: 'Save moni', withdrawBtn: 'Comot my savings',
  savShare: 'End of year share', withdrawn: 'Don comot', waitVote: 'Di wait vote', handedOver: 'Don give am'
});
Object.assign(window.NJ_LED.en, {
  saving_recorded: '{a} recorded a saving of {amount} for {name}', saving_confirmed: '{a} confirmed {name}’s saving of {amount}',
  withdrawal_requested: '{name} asked to withdraw {amount} from their savings', withdrawal_approved: 'By vote, {name} may withdraw {amount}',
  withdrawal_confirmed: '{a} confirmed the withdrawal of {amount} for {name}', savings_shareout_proposed: '{a} proposed the year-end share-out (savings back + {amount} earned)',
  savings_shareout_done: 'By vote, the year-end share-out was made: savings back + {amount} earned'
});
Object.assign(window.NJ_LED.fr, {
  saving_recorded: '{a} a enregistré une épargne de {amount} pour {name}', saving_confirmed: '{a} a confirmé l’épargne de {amount} de {name}',
  withdrawal_requested: '{name} demande à retirer {amount} de son épargne', withdrawal_approved: 'Par vote, {name} peut retirer {amount}',
  withdrawal_confirmed: '{a} a confirmé le retrait de {amount} pour {name}', savings_shareout_proposed: '{a} propose le partage de fin d’année (épargne rendue + {amount} de gains)',
  savings_shareout_done: 'Par vote, le partage de fin d’année est fait : épargne rendue + {amount} de gains'
});

/* ───────────── 011: postpone a round, leave and settle up, reshuffle ───────────── */
Object.assign(window.NJ_T.en, {
  left: 'Left', getsBack: 'Gets back', postponeBtn: 'Postpone this round', reshuffleBtn: 'Redraw the turns', leaveBtn: 'Leave the group', leaveFor: 'Leave and settle up',
  postponeV: 'Postpone round', andLater: 'later rounds move too', reshuffleV: 'New random draw for the turns not yet received', leaveV: 'Leaves the group',
  newDate: 'New date', shiftAll: 'Move all the later rounds by the same number of days', shiftAllHint: 'Without this, the new date must be before the next round ({date}).',
  postponeHint: 'For an emergency. The group votes. Today this round is due on {date}. Loan interest dates do not change.',
  reshuffleHint: 'A new random order for everyone who has not received the pot yet. Those who already received keep their place. The group votes, and the draw happens when the vote passes.',
  leaveHint: 'Stops paying now. Their turn moves to the end of the cycle, and at that turn they get back what they paid in this cycle: {amount}. The rest of that pot goes to the group fund.',
  leaveRules: 'Not possible after receiving the pot (then they keep paying, or their guarantor or deposit pays), with a loan or guarantee in progress, or with savings left. The group votes.',
  leftBenNote: '{name} left the group. They get back {amount}; the rest of this pot goes to the group fund.'
});
Object.assign(window.NJ_T.en.err, {
  overlaps_next: 'That date is after the next round. Tick “move all the later rounds” or choose an earlier date.',
  nothing_to_shuffle: 'At least two members must still be waiting for their turn.', already_received: 'This member already received the pot. They must keep paying until the end of the cycle; their guarantor or deposit can pay for them.',
  rotation_only: 'This is only possible in a rotation njangi. In a bidding njangi, use “Replace”.'
});
Object.assign(window.NJ_T.fr, {
  left: 'Parti', getsBack: 'Récupère', postponeBtn: 'Reporter ce tour', reshuffleBtn: 'Retirer l’ordre au sort', leaveBtn: 'Quitter le groupe', leaveFor: 'Départ et règlement',
  postponeV: 'Reporter le tour', andLater: 'les tours suivants bougent aussi', reshuffleV: 'Nouveau tirage pour les tours pas encore reçus', leaveV: 'Quitte le groupe',
  newDate: 'Nouvelle date', shiftAll: 'Décaler tous les tours suivants du même nombre de jours', shiftAllHint: 'Sinon, la nouvelle date doit être avant le tour suivant ({date}).',
  postponeHint: 'En cas d’urgence. Le groupe vote. Ce tour est prévu le {date}. Les dates d’intérêt des prêts ne changent pas.',
  reshuffleHint: 'Un nouvel ordre au sort pour tous ceux qui n’ont pas encore reçu la cagnotte. Ceux qui l’ont reçue gardent leur place. Le groupe vote, et le tirage se fait quand le vote passe.',
  leaveHint: 'Arrête de payer maintenant. Son tour passe à la fin du cycle, et à ce tour il récupère ce qu’il a versé ce cycle : {amount}. Le reste de cette cagnotte va à la caisse du groupe.',
  leaveRules: 'Impossible après avoir reçu la cagnotte (il continue alors de payer, ou son garant ou sa caution paie), avec un prêt ou une garantie en cours, ou avec de l’épargne. Le groupe vote.',
  leftBenNote: '{name} a quitté le groupe. Il récupère {amount} ; le reste de cette cagnotte va à la caisse du groupe.'
});
Object.assign(window.NJ_T.fr.err, {
  overlaps_next: 'Cette date est après le tour suivant. Coche « décaler tous les tours suivants » ou choisis une date plus tôt.',
  nothing_to_shuffle: 'Au moins deux membres doivent encore attendre leur tour.', already_received: 'Ce membre a déjà reçu la cagnotte. Il doit payer jusqu’à la fin du cycle ; son garant ou sa caution peut payer pour lui.',
  rotation_only: 'Possible seulement dans une njangi à tour de rôle. Dans une njangi aux enchères, utilise « Remplacer ».'
});
Object.assign(window.NJ_T.pcm, {
  left: 'Don comot', getsBack: 'Go collect', postponeBtn: 'Push dis turn forward', reshuffleBtn: 'Draw the turns again', leaveBtn: 'Comot for group', leaveFor: 'Comot and settle',
  newDate: 'New date', postponeV: 'Push turn', leaveV: 'Di comot for group'
});
Object.assign(window.NJ_LED.en, {
  postpone_proposed: '{a} proposed to postpone round {round} to {date}', round_postponed: 'By vote, round {round} moved to {date}',
  reshuffle_proposed: '{a} proposed a new draw for the remaining turns', turns_reshuffled: 'By vote, the remaining turns were drawn again: {order}',
  leave_requested: '{name} asked to leave the group (gets back {amount} at the end)', member_left: 'By vote, {name} left the group and gets back {amount} at the end of the cycle'
});
Object.assign(window.NJ_LED.fr, {
  postpone_proposed: '{a} propose de reporter le tour {round} au {date}', round_postponed: 'Par vote, le tour {round} passe au {date}',
  reshuffle_proposed: '{a} propose un nouveau tirage des tours restants', turns_reshuffled: 'Par vote, les tours restants ont été retirés : {order}',
  leave_requested: '{name} demande à quitter le groupe (récupère {amount} à la fin)', member_left: 'Par vote, {name} quitte le groupe et récupère {amount} à la fin du cycle'
});

/* ───────────── 013: account safety ───────────── */
Object.assign(window.NJ_T.en, {
  neverAsk: 'NjangiKwat never asks you to send money, your PIN or a sign-in code. Pay contributions only to the treasurer of your group, whom you know.',
  payOnlyTreasurer: 'Pay only to your group’s treasurer. NjangiKwat never asks you to send money to a number by message.',
  waCountries: 'WhatsApp codes are not available for numbers in this country yet. Please use email.',
  devicesT: 'Your devices', devicesHint: 'Phones and computers where your NjangiKwat account is signed in. If you see one you do not know, sign out of all other devices.',
  thisDevice: 'this device', lastUsed: 'last used', aDevice: 'A device', signOutOthers: 'Sign out of all other devices',
  signOutOthersQ: 'Sign out on every other phone and computer? They will need a new code to sign in again. This phone stays signed in.',
  signedOutOthers: 'Signed out on all other devices', itWasMe: 'It was me',
  newDeviceBanner: 'Your account was signed in on a new device: {device}, {when}. Not you?'
});
Object.assign(window.NJ_T.fr, {
  neverAsk: 'NjangiKwat ne te demande jamais d’envoyer de l’argent, ton code PIN ou un code de connexion. Paie tes cotisations seulement au trésorier de ton groupe, que tu connais.',
  payOnlyTreasurer: 'Paie seulement au trésorier de ton groupe. NjangiKwat ne te demande jamais d’envoyer de l’argent à un numéro par message.',
  waCountries: 'Les codes WhatsApp ne sont pas encore disponibles pour les numéros de ce pays. Utilise l’e-mail.',
  devicesT: 'Tes appareils', devicesHint: 'Les téléphones et ordinateurs où ton compte NjangiKwat est connecté. Si tu en vois un que tu ne connais pas, déconnecte les autres appareils.',
  thisDevice: 'cet appareil', lastUsed: 'utilisé', aDevice: 'Un appareil', signOutOthers: 'Déconnecter les autres appareils',
  signOutOthersQ: 'Déconnecter tous les autres téléphones et ordinateurs ? Il faudra un nouveau code pour s’y reconnecter. Ce téléphone reste connecté.',
  signedOutOthers: 'Les autres appareils sont déconnectés', itWasMe: 'C’était moi',
  newDeviceBanner: 'Ton compte a été connecté sur un nouvel appareil : {device}, {when}. Ce n’est pas toi ?'
});
Object.assign(window.NJ_T.pcm, {
  neverAsk: 'NjangiKwat no go ever ask you make you send moni, ya PIN or sign-in code. Pay contribution only to ya group treasurer wey you sabi.',
  payOnlyTreasurer: 'Pay only to ya group treasurer. NjangiKwat no di ask make you send moni for number by message.',
  devicesT: 'Ya phones', signOutOthers: 'Sign out for all other phones', itWasMe: 'Na me', thisDevice: 'dis phone',
  newDeviceBanner: 'Somebody sign in for ya account for new phone: {device}, {when}. No be you?'
});

/* ───────────── 014: admin panel ───────────── */
Object.assign(window.NJ_T.en, {
  adminT: 'Admin', adminHint: 'App-wide switches for NjangiKwat. Only you can see this.', adminOpen: 'Open the admin panel', adminChanged: 'Changed',
  adminWaT: 'WhatsApp sign-in', adminWaOn: 'Show “Send code by WhatsApp” to everyone',
  adminWaHint: 'Turn this on only once Meta has approved the WhatsApp template; before that, codes cannot be delivered. Email sign-in always stays available.',
  adminCountriesT: 'Countries that can get WhatsApp codes', adminAll: 'All countries', adminOnly: 'Only these country codes',
  adminCodes: 'Country codes', adminCodesHint: 'Separate with commas, without +. Examples: 237 Cameroon, 1 Canada/USA, 44 UK, 33 France, 49 Germany, 234 Nigeria.',
  adminCodesNeeded: 'Enter at least one country code.', adminSaved: 'Saved. It applies right away.',
  adminStatsT: 'Usage', adminUsers: 'People signed up', adminGroups: 'Njangis', adminRunning: 'running',
  adminCodes24: 'WhatsApp codes sent, last 24 hours', adminCodes1h: 'WhatsApp codes sent, last hour',
  adminLimits: 'Limits that always apply: 3 codes per number every 10 minutes, 8 per day, 300 per hour for all numbers together.'
});
Object.assign(window.NJ_T.fr, {
  adminT: 'Admin', adminHint: 'Réglages de toute l’application. Toi seul vois cette partie.', adminOpen: 'Ouvrir le panneau admin', adminChanged: 'Modifié',
  adminWaT: 'Connexion par WhatsApp', adminWaOn: 'Afficher « Recevoir le code par WhatsApp » pour tout le monde',
  adminWaHint: 'Active-le seulement quand Meta a approuvé le modèle WhatsApp ; avant, les codes ne peuvent pas être livrés. La connexion par e-mail reste toujours disponible.',
  adminCountriesT: 'Pays qui peuvent recevoir les codes WhatsApp', adminAll: 'Tous les pays', adminOnly: 'Seulement ces indicatifs',
  adminCodes: 'Indicatifs pays', adminCodesHint: 'Sépare par des virgules, sans +. Exemples : 237 Cameroun, 1 Canada/USA, 44 Royaume-Uni, 33 France, 49 Allemagne, 234 Nigeria.',
  adminCodesNeeded: 'Indique au moins un indicatif.', adminSaved: 'Enregistré. C’est appliqué tout de suite.',
  adminStatsT: 'Utilisation', adminUsers: 'Personnes inscrites', adminGroups: 'Njangis', adminRunning: 'en cours',
  adminCodes24: 'Codes WhatsApp envoyés, dernières 24 heures', adminCodes1h: 'Codes WhatsApp envoyés, dernière heure',
  adminLimits: 'Limites toujours actives : 3 codes par numéro toutes les 10 minutes, 8 par jour, 300 par heure pour tous les numéros ensemble.'
});
Object.assign(window.NJ_T.en.err, { not_admin: 'Only the app admin can do that.' });
Object.assign(window.NJ_T.fr.err, { not_admin: 'Seul l’admin de l’application peut faire cela.' });

/* ───────────── link a WhatsApp number to an account ───────────── */
Object.assign(window.NJ_T.en, {
  linkT: 'Sign in with WhatsApp too', linkHint: 'Add your WhatsApp number to this account. Then a WhatsApp code or an email code both open the same account and groups.',
  linkHas: 'WhatsApp number on this account: {phone}. A WhatsApp code to this number or an email code both open this account.',
  linkSend: 'Send me a WhatsApp code', linkChange: 'Change the number', linkCode: 'Code sent by WhatsApp to {phone}', linkConfirm: 'Add this number',
  linkDone: 'Done. You can now sign in with this WhatsApp number too.', badPhone: 'Check the phone number, with the country code.',
  codeSentWa: 'Code sent by WhatsApp.', linkTaken: 'This number already has its own NjangiKwat account. Use another number, or ask the app admin to remove that account first.'
});
Object.assign(window.NJ_T.fr, {
  linkT: 'Se connecter aussi par WhatsApp', linkHint: 'Ajoute ton numéro WhatsApp à ce compte. Ensuite, un code WhatsApp ou un code par e-mail ouvrent le même compte et les mêmes groupes.',
  linkHas: 'Numéro WhatsApp de ce compte : {phone}. Un code WhatsApp à ce numéro ou un code par e-mail ouvrent ce compte.',
  linkSend: 'M’envoyer un code WhatsApp', linkChange: 'Changer le numéro', linkCode: 'Code envoyé par WhatsApp au {phone}', linkConfirm: 'Ajouter ce numéro',
  linkDone: 'C’est fait. Tu peux aussi te connecter avec ce numéro WhatsApp.', badPhone: 'Vérifie le numéro, avec l’indicatif du pays.',
  codeSentWa: 'Code envoyé par WhatsApp.', linkTaken: 'Ce numéro a déjà son propre compte NjangiKwat. Utilise un autre numéro, ou demande à l’admin de supprimer d’abord ce compte.'
});
Object.assign(window.NJ_T.pcm, { linkT: 'Sign in with WhatsApp too', linkSend: 'Send me WhatsApp code', linkConfirm: 'Add dis number' });

/* ───────────── 015: admin insights ───────────── */
Object.assign(window.NJ_T.en, {
  insT: 'Insights', insHint: 'Totals across all njangis. No group or person is named.', insAsOf: 'As of',
  insMembers: 'Members in njangis', insMoney: 'Money tracked', insOnTime: 'Paid on time', insPots: 'Pots handed over',
  insCycles: 'Cycles completed', insRenewed: 'njangis started a new cycle', insLoans: 'Loans given', insSavings: 'Saved',
  insSignups: 'People signing up', insMoneyMonth: 'Money tracked each month ({cur})', insActive: 'Active njangis',
  insCountries: 'Where people are (from phone numbers)', insEmailOnly: 'Email only (country unknown)', insTable: 'Month by month',
  insMonth: 'Month', insNewGroups: 'New njangis', insActiveMembers: 'Members who paid', insPayments: 'Payments confirmed'
});
Object.assign(window.NJ_T.fr, {
  insT: 'Statistiques', insHint: 'Totaux de toutes les njangis. Aucun groupe ni aucune personne n’est nommé.', insAsOf: 'Au',
  insMembers: 'Membres des njangis', insMoney: 'Argent suivi', insOnTime: 'Payé à temps', insPots: 'Cagnottes remises',
  insCycles: 'Cycles terminés', insRenewed: 'njangis ont recommencé un cycle', insLoans: 'Prêts accordés', insSavings: 'Épargné',
  insSignups: 'Inscriptions', insMoneyMonth: 'Argent suivi par mois ({cur})', insActive: 'Njangis actives',
  insCountries: 'Où sont les gens (d’après les numéros)', insEmailOnly: 'E-mail seulement (pays inconnu)', insTable: 'Mois par mois',
  insMonth: 'Mois', insNewGroups: 'Nouvelles njangis', insActiveMembers: 'Membres qui ont payé', insPayments: 'Paiements confirmés'
});

/* ───────────── How it works (public page) ───────────── */
Object.assign(window.NJ_T.en, {
  follow: 'Follow NjangiKwat', howT: 'How NjangiKwat works', howLead: 'Your njangi, on every member’s phone. No book to lose, no “I don pay” arguments.',
  how1t: 'Open it and keep it.', how1: 'Go to njangikwat.ayongnestudio.com and add it to your home screen. Nothing to download from a store.',
  how2t: 'Sign in with a code.', how2: 'Get a code on WhatsApp or by email. No password to remember.',
  how3t: 'Create your njangi.', how3: 'Set the amount, how often you pay, fines and your rules, then share the invite on WhatsApp. Members join with the code.',
  how4t: 'Draw the order fairly.', how4: 'The app draws the turns at random, or you enter the order you agreed. Everyone sees the result.',
  how5t: 'Pay and confirm.', how5: 'Each payment counts only when the member and an officer have both confirmed it. Late fines are added automatically.',
  how6t: 'Hand over the pot.', how6: 'One officer records the handover, a second person approves it, and the receiver confirms they got it.',
  how7t: 'Decide together.', how7: 'Postponing a round, a member leaving, rule changes: the group votes and the app applies the result.',
  howAt: 'Also inside', howA: 'Loans with interest on the same deadlines as contributions, savings with a fair year-end share-out, a social fund, meetings and signed minutes, statements and a dashboard.',
  howBt: 'Safe by design', howB: 'A history nobody can edit, two people for every franc, alerts when your account opens on a new phone, and a private watermark on every screen. NjangiKwat never asks you to send money, your PIN or a code.',
  howCt: 'For your whole family', howC: 'English, French and Pidgin. Works on a weak network and on any phone browser. Members can join from Cameroon or abroad.'
});
Object.assign(window.NJ_T.fr, {
  follow: 'Suivre NjangiKwat', howT: 'Comment marche NjangiKwat', howLead: 'Ta njangi, sur le téléphone de chaque membre. Plus de cahier perdu, plus de disputes « j’ai déjà payé ».',
  how1t: 'Ouvre-la et garde-la.', how1: 'Va sur njangikwat.ayongnestudio.com et ajoute-la à ton écran d’accueil. Rien à télécharger dans un store.',
  how2t: 'Connecte-toi avec un code.', how2: 'Reçois un code sur WhatsApp ou par e-mail. Aucun mot de passe à retenir.',
  how3t: 'Crée ta njangi.', how3: 'Fixe le montant, la fréquence, les amendes et vos règles, puis partage l’invitation sur WhatsApp. Les membres rejoignent avec le code.',
  how4t: 'Tire l’ordre au sort.', how4: 'L’application tire les tours au hasard, ou tu saisis l’ordre convenu. Tout le monde voit le résultat.',
  how5t: 'Paie et confirme.', how5: 'Un paiement ne compte que quand le membre et un responsable l’ont tous deux confirmé. Les amendes de retard s’ajoutent toutes seules.',
  how6t: 'Remets la cagnotte.', how6: 'Un responsable enregistre la remise, une deuxième personne l’approuve, et le bénéficiaire confirme l’avoir reçue.',
  how7t: 'Décidez ensemble.', how7: 'Reporter un tour, le départ d’un membre, un changement de règle : le groupe vote et l’application applique le résultat.',
  howAt: 'Aussi dedans', howA: 'Des prêts avec intérêts aux mêmes échéances que les cotisations, une épargne avec un partage juste en fin d’année, une caisse sociale, des réunions et des procès-verbaux signés, des relevés et un tableau de bord.',
  howBt: 'Sûr dès le départ', howB: 'Un historique que personne ne peut modifier, deux personnes pour chaque franc, des alertes quand ton compte s’ouvre sur un nouveau téléphone, et un filigrane privé sur chaque écran. NjangiKwat ne te demande jamais d’envoyer de l’argent, ton code PIN ou un code.',
  howCt: 'Pour toute la famille', howC: 'Anglais, français et pidgin. Marche avec un réseau faible et sur n’importe quel navigateur de téléphone. Les membres peuvent rejoindre depuis le Cameroun ou l’étranger.'
});
Object.assign(window.NJ_T.pcm, {
  follow: 'Follow NjangiKwat', howT: 'How NjangiKwat di work', howLead: 'Ya njangi, for every member e phone. No book wey go lost, no more “I don pay” palaver.',
  how1t: 'Open am, keep am.', how1: 'Go for njangikwat.ayongnestudio.com, put am for ya home screen. You no need download for store.',
  how2t: 'Sign in with code.', how2: 'Collect code for WhatsApp or email. No password wey you go forget.',
  how3t: 'Create ya njangi.', how3: 'Put di amount, how often wuna di pay, fines and wuna rules, then share di invite for WhatsApp. Members go join with di code.',
  how4t: 'Draw di order fair-fair.', how4: 'Di app go draw di turns anyhow, or you put di order wey wuna agree. Everybody go see am.',
  how5t: 'Pay and confirm.', how5: 'Payment count only when member and officer don confirm am both. Late fine go add by imsef.',
  how6t: 'Give di pot.', how6: 'One officer write di handover, second person approve am, and di person wey collect go confirm say e don receive.',
  how7t: 'Decide together.', how7: 'Push turn forward, member wey wan comot, change rule: di group vote and di app do wetin wuna decide.'
});

/* ───────────── 016: money PIN, two-thirds votes, votes decided at meetings, how votes count, where bids go ───────────── */
Object.assign(window.NJ_T.en, {
  pinT: 'Money PIN', pinAsk: 'Enter your money PIN to continue.', pinGo: 'Continue',
  pinCreate: 'Create a money PIN of 4 to 6 digits. NjangiKwat asks for it before any money action, so nobody can use your phone to move money in your name.',
  pinNew: 'New PIN', pinAgain: 'Type it again', pinOld: 'Current PIN', pinMismatch: 'The two PINs are not the same.',
  pinWrong: 'Wrong PIN. After 5 wrong tries it locks for 15 minutes.', pinLockedT: 'Too many wrong tries. Try again after {time}.',
  pinForgot: 'Forgot PIN?', pinForgotHow: 'To reset it: sign out, sign in again with a fresh code, then set a new PIN within 15 minutes.',
  pinSignOut: 'Sign out to reset', pinSetNew: 'Set a new PIN', pinChange: 'Change PIN', pinSaved: 'PIN saved',
  pinHint: 'Asked before payments, payouts, loans, savings and fund money. It is checked by the server, not just this phone. Separate from the screen lock.',
  pinNone: 'No money PIN yet. You will be asked to create one at your first money action.', pinIsSet: 'Your money PIN is set.',
  twoThirds: 'Needs two-thirds', twoThirdsHint: 'For big decisions: passes only when at least 2 of every 3 members say yes.',
  byHands: 'Counted by hands', atMeeting: 'Decide at the meeting on {date}', atMeetingHint: 'Members vote ahead in the app. The vote stays open until the end of the meeting day, so the group can discuss first.',
  closesAtMeeting: 'Decided at the meeting on {date}', toDecide: 'To decide at this meeting',
  voteRule: 'Simple questions pass when more than half of members vote yes. Big decisions (a member leaving or replaced, money rules, redrawing turns, share-outs) need two-thirds. At the deadline, the result counts the members who voted.',
  vhands: 'Votes count', vhands0: 'One vote per person', vhands1: 'By hands (2 hands = 2 votes)',
  bshare: 'Bids go to', bshare0: 'The group fund', bshare1: 'Members still waiting for their turn', bshareHint: 'Only used in bidding njangis. Changing either rule after the start needs a two-thirds vote.',
  k_vote_by_hands: 'How votes count', k_bids_to_members: 'Where bids go'
});
Object.assign(window.NJ_T.en.err, { pin_needed: 'Enter your money PIN first.', bad_pin: 'The PIN must be 4 to 6 digits.', wrong_pin: 'Wrong PIN.', pin_locked: 'Too many wrong tries. Wait 15 minutes.', no_pin: 'Create a money PIN first.', bad_meeting: 'Pick a planned meeting in the next 60 days.' });
Object.assign(window.NJ_T.fr, {
  pinT: 'Code secret argent', pinAsk: 'Entre ton code secret pour continuer.', pinGo: 'Continuer',
  pinCreate: 'Crée un code secret de 4 à 6 chiffres. NjangiKwat le demande avant chaque action d’argent, pour que personne ne puisse utiliser ton téléphone pour bouger l’argent à ta place.',
  pinNew: 'Nouveau code', pinAgain: 'Retape-le', pinOld: 'Code actuel', pinMismatch: 'Les deux codes ne sont pas pareils.',
  pinWrong: 'Mauvais code. Après 5 erreurs, il est bloqué 15 minutes.', pinLockedT: 'Trop d’erreurs. Réessaie après {time}.',
  pinForgot: 'Code oublié ?', pinForgotHow: 'Pour le changer : déconnecte-toi, reconnecte-toi avec un nouveau code reçu, puis choisis un nouveau code dans les 15 minutes.',
  pinSignOut: 'Se déconnecter pour changer', pinSetNew: 'Choisir un nouveau code', pinChange: 'Changer le code', pinSaved: 'Code enregistré',
  pinHint: 'Demandé avant les paiements, remises, prêts, épargne et argent de la caisse. Vérifié par le serveur, pas seulement par ce téléphone. Différent du verrou d’écran.',
  pinNone: 'Pas encore de code secret. Il te sera demandé à ta première action d’argent.', pinIsSet: 'Ton code secret est en place.',
  twoThirds: 'Deux tiers requis', twoThirdsHint: 'Pour les grandes décisions : passe seulement si au moins 2 membres sur 3 disent oui.',
  byHands: 'Compté par mains', atMeeting: 'Décider à la réunion du {date}', atMeetingHint: 'Les membres votent à l’avance dans l’appli. Le vote reste ouvert jusqu’à la fin du jour de réunion, pour en discuter d’abord.',
  closesAtMeeting: 'Décidé à la réunion du {date}', toDecide: 'À décider à cette réunion',
  voteRule: 'Les questions simples passent si plus de la moitié des membres votent oui. Les grandes décisions (départ ou remplacement d’un membre, règles d’argent, nouveau tirage, partages) demandent deux tiers. À la date limite, on compte les membres qui ont voté.',
  vhands: 'Les votes comptent', vhands0: 'Une voix par personne', vhands1: 'Par mains (2 mains = 2 voix)',
  bshare: 'Les enchères vont à', bshare0: 'La caisse du groupe', bshare1: 'Les membres qui attendent leur tour', bshareHint: 'Seulement pour les njangis à enchères. Changer l’une de ces règles après le début demande un vote des deux tiers.',
  k_vote_by_hands: 'Façon de compter les votes', k_bids_to_members: 'Où vont les enchères'
});
Object.assign(window.NJ_T.fr.err, { pin_needed: 'Entre d’abord ton code secret.', bad_pin: 'Le code doit avoir 4 à 6 chiffres.', wrong_pin: 'Mauvais code.', pin_locked: 'Trop d’erreurs. Attends 15 minutes.', no_pin: 'Crée d’abord un code secret.', bad_meeting: 'Choisis une réunion prévue dans les 60 prochains jours.' });
Object.assign(window.NJ_T.pcm, {
  pinT: 'Money PIN', pinAsk: 'Put your money PIN make you continue.', pinGo: 'Continue',
  pinCreate: 'Make money PIN wey get 4 to 6 number. NjangiKwat go ask am before any money business, so nobody fit use your phone move money for your name.',
  pinNew: 'New PIN', pinAgain: 'Write am again', pinOld: 'Old PIN', pinMismatch: 'The two PIN no be the same.',
  pinWrong: 'PIN no correct. If you miss 5 times, e go lock for 15 minutes.', pinLockedT: 'You don miss too much. Try again after {time}.',
  pinForgot: 'You forget PIN?', pinForgotHow: 'For change am: sign out, sign in again with new code, then put new PIN before 15 minutes pass.',
  pinSignOut: 'Sign out make you change am', pinSetNew: 'Put new PIN', pinChange: 'Change PIN', pinSaved: 'PIN don save',
  twoThirds: 'Need two-thirds', twoThirdsHint: 'For big matter: e pass only when at least 2 for every 3 memba talk yes.',
  byHands: 'Na hands dem count', atMeeting: 'Decide for meeting of {date}', closesAtMeeting: 'Dem go decide for meeting of {date}', toDecide: 'Wetin we go decide for dis meeting',
  vhands: 'How vote di count', vhands0: 'One person, one vote', vhands1: 'By hands (2 hands = 2 votes)',
  bshare: 'Bid money go', bshare0: 'For group box', bshare1: 'For people wey never collect'
});
Object.assign(window.NJ_LED.en, { bid_shared: 'Bid of {amount} on round {round} shared with members still waiting ({per_hand} per hand)', vote_linked_meeting: 'Vote “{question}” will be decided at the meeting on {date}' });
Object.assign(window.NJ_LED.fr, { bid_shared: 'Enchère de {amount} au tour {round} partagée entre les membres qui attendent ({per_hand} par main)', vote_linked_meeting: 'Le vote « {question} » sera décidé à la réunion du {date}' });

/* ───────────── 017: adverts ───────────── */
Object.assign(window.NJ_T.en, {
  adsT: 'Offers', adLabel: 'Sponsored', adOpen: 'Find out more', adNone: 'No offers right now.',
  adsSafe: 'Offers from NjangiKwat partners. NjangiKwat never asks you to pay your njangi, or share your PIN or a code, through an advert.',
  adsAdminT: 'Adverts', adsOn: 'Show adverts in the app', adsOnHint: 'One switch for everyone. Off: no advert shows anywhere. Only view and tap counts are kept, never who saw what.',
  adNew: 'New advert', adNoneAdmin: 'No adverts yet.', adActive: 'Showing', adPaused: 'Paused', adViews: 'views', adClicks: 'taps',
  adDelete: 'Delete', adDeleteAsk: 'Delete the advert “{title}”? This cannot be undone.', edit: 'Edit', saved: 'Saved',
  adSponsor: 'Advertiser', adTitle: 'Headline', adBody: 'Text (up to 280 characters)', adLink: 'Link (https://…)', adLinkLabel: 'Button words',
  adImage: 'Picture (JPG, PNG or WebP, up to 1 MB)', adImageRemove: 'Remove the picture', adWhere: 'Where it shows',
  adPl_page: 'Offers page', adPl_home: 'Home card', adPl_group: 'Group card', adFrom: 'From (optional)', adTo: 'Until (optional)',
  adBadLink: 'The link must start with https://', adPickPlace: 'Choose at least one place.', adTooBig: 'The picture is over 1 MB.'
});
Object.assign(window.NJ_T.fr, {
  adsT: 'Offres', adLabel: 'Sponsorisé', adOpen: 'En savoir plus', adNone: 'Pas d’offre pour le moment.',
  adsSafe: 'Offres des partenaires de NjangiKwat. NjangiKwat ne te demande jamais de payer ta njangi, ni de donner ton code secret ou un code reçu, par une publicité.',
  adsAdminT: 'Publicités', adsOn: 'Afficher les publicités dans l’appli', adsOnHint: 'Un seul bouton pour tout le monde. Éteint : aucune publicité nulle part. Seuls les nombres de vues et de clics sont gardés, jamais qui a vu quoi.',
  adNew: 'Nouvelle publicité', adNoneAdmin: 'Pas encore de publicité.', adActive: 'En ligne', adPaused: 'En pause', adViews: 'vues', adClicks: 'clics',
  adDelete: 'Supprimer', adDeleteAsk: 'Supprimer la publicité « {title} » ? C’est définitif.', edit: 'Modifier', saved: 'Enregistré',
  adSponsor: 'Annonceur', adTitle: 'Titre', adBody: 'Texte (280 caractères au plus)', adLink: 'Lien (https://…)', adLinkLabel: 'Texte du bouton',
  adImage: 'Image (JPG, PNG ou WebP, 1 Mo au plus)', adImageRemove: 'Retirer l’image', adWhere: 'Où elle s’affiche',
  adPl_page: 'Page Offres', adPl_home: 'Carte d’accueil', adPl_group: 'Carte dans les groupes', adFrom: 'Du (facultatif)', adTo: 'Au (facultatif)',
  adBadLink: 'Le lien doit commencer par https://', adPickPlace: 'Choisis au moins un endroit.', adTooBig: 'L’image dépasse 1 Mo.'
});
Object.assign(window.NJ_T.pcm, {
  adsT: 'Offers', adLabel: 'Sponsored', adOpen: 'Check am', adNone: 'No offer now.',
  adsSafe: 'Offers from NjangiKwat partners. NjangiKwat no go ever ask you pay your njangi, or give your PIN or code, through advert.',
  edit: 'Change', saved: 'E don save'
});

/* ───────────── 018: YouTube video adverts ───────────── */
Object.assign(window.NJ_T.en, { adPlay: 'Play video', adTapPlay: 'Tap to play · uses mobile data', adPlays: 'plays',
  adVideo: 'YouTube video link (optional)', adVideoHint: 'Paste a YouTube link (youtube.com or youtu.be). The video plays from YouTube, so it uses no NjangiKwat storage, and only when a member taps it. Your picture, if any, shows before it plays.',
  adBadVideo: 'Use a YouTube link, for example https://youtu.be/…' });
Object.assign(window.NJ_T.fr, { adPlay: 'Lire la vidéo', adTapPlay: 'Touche pour lire · utilise des données', adPlays: 'lectures',
  adVideo: 'Lien vidéo YouTube (facultatif)', adVideoHint: 'Colle un lien YouTube (youtube.com ou youtu.be). La vidéo est lue depuis YouTube, donc elle n’utilise pas le stockage de NjangiKwat, et seulement quand un membre la touche. Ton image, s’il y en a une, s’affiche avant.',
  adBadVideo: 'Utilise un lien YouTube, par exemple https://youtu.be/…' });
Object.assign(window.NJ_T.pcm, { adPlay: 'Play video', adTapPlay: 'Touch am make e play · e go use data' });

/* ───────────── 019: switchable video uploads ───────────── */
Object.assign(window.NJ_T.en, { adVuOn: 'Allow short video uploads (uses storage)', adVuHint: 'Off by default. Off: no new video file can be uploaded; videos already uploaded keep playing. Storage used by videos: {mb} MB.',
  adVideoFile: 'Or upload a short video (MP4, up to 5 MB)', adVideoFileHint: 'Keep it under 30 seconds. It plays only when a member taps it.', adVideoKept: 'This advert has an uploaded video. Video uploads are switched off, so it cannot be replaced, only kept or removed.',
  adVideoRemove: 'Remove the uploaded video', adOneVideo: 'Use either a YouTube link or an uploaded video, not both.', adVideoTooBig: 'The video must be an MP4 of 5 MB or less.' });
Object.assign(window.NJ_T.en.err, { video_off: 'Video uploads are switched off in the Admin panel.' });
Object.assign(window.NJ_T.fr, { adVuOn: 'Autoriser l’envoi de courtes vidéos (utilise du stockage)', adVuHint: 'Éteint par défaut. Éteint : aucune nouvelle vidéo ne peut être envoyée ; les vidéos déjà envoyées restent lisibles. Stockage utilisé par les vidéos : {mb} Mo.',
  adVideoFile: 'Ou envoyer une courte vidéo (MP4, 5 Mo au plus)', adVideoFileHint: 'Moins de 30 secondes. Elle se lit seulement quand un membre la touche.', adVideoKept: 'Cette publicité a une vidéo envoyée. L’envoi de vidéos est éteint : on peut la garder ou la retirer, pas la remplacer.',
  adVideoRemove: 'Retirer la vidéo envoyée', adOneVideo: 'Utilise soit un lien YouTube, soit une vidéo envoyée, pas les deux.', adVideoTooBig: 'La vidéo doit être un MP4 de 5 Mo au plus.' });
Object.assign(window.NJ_T.fr.err, { video_off: 'L’envoi de vidéos est éteint dans le panneau Admin.' });

/* ───────────── bottom bar on phones ───────────── */
Object.assign(window.NJ_T.en, { navHome: 'Home', navMain: 'Main', navMoney: 'Money', navMore: 'More', navMe: 'Me' });
Object.assign(window.NJ_T.fr, { navHome: 'Accueil', navMain: 'Menu principal', navMoney: 'Argent', navMore: 'Plus', navMe: 'Moi' });
Object.assign(window.NJ_T.pcm, { navHome: 'Home', navMain: 'Main', navMoney: 'Money', navMore: 'More', navMe: 'Me' });

/* ───────────── 020: group plans ───────────── */
Object.assign(window.NJ_T.en, {
  planT: 'NjangiKwat plan', planSt_free: 'Free access', planSt_small: 'Free (small group)', planSt_active: 'Paid', planSt_trial: 'Free trial', planSt_grace: 'Renew soon', planSt_expired: 'Ended', planSt_off: 'Off',
  planFree: 'This group has free access to NjangiKwat.', planSmall: 'Groups of up to {n} members use NjangiKwat for free.', planActive: 'Paid until {date}.', planTrial: 'Free trial until {date}.',
  planGrace: 'The plan has ended. Everything still works until {date}; renew to keep starting new cycles.', planExpired: 'The plan has ended. Everything already started keeps working, but a new draw or cycle waits until it is renewed.',
  planWhat: 'One plan for the whole group, paid by the president or treasurer. Members never pay NjangiKwat. Your records always stay, even if the plan ends.',
  planPay: 'Pay for', planMonths1: '1 month', planMonths3: '3 months', planMonths12: '12 months', planCard: 'Card', planPhone: 'MoMo / Orange Money number',
  planGo: 'Continue to secure payment', planSafe: 'You pay on Flutterwave’s secure page. NjangiKwat never sees your PIN or card number.',
  planPrice: 'Price: {price} a month.', planAskOfficer: 'The president or treasurer can renew it.', planRenew: 'Renew the plan',
  planOpening: 'Opening the payment page…', planChecking: 'Checking your payment…', planPaidOk: 'Payment received. Thank you!', planPaidFail: 'The payment did not go through. Nothing was taken.',
  planPending: 'Payment still being confirmed. Check again in a few minutes.', planBadPhone: 'Enter the MoMo or Orange Money number, like 6XX XX XX XX.',
  payAdminT: 'Payments and group plans', payOn: 'Turn on group plans and payments', payOnHint: 'Off: nobody sees plans or prices and nothing is limited. On: every group starts its free trial today.',
  payTrial: 'Free trial (days)', payGrace: 'Extra days after a plan ends', payFreeMembers: 'Free for groups of up to (members)', payFreeMembersHint: '0 = no free size. Example: 5 lets groups of 5 or fewer use it for free.',
  payRevenue: 'Received', payPrices: 'Prices by currency', payPricesHint: 'Each group pays in its own currency. A group whose currency has no price cannot pay yet.',
  payCurrency: 'Currency (3 letters)', payMonthly: 'Price per month', payYearly: 'Price for 12 months (optional)', payPriceSave: 'Save price', payPriceBad: 'Enter a 3-letter currency and a monthly price.',
  payPriceDelAsk: 'Remove the {cur} price?', payMonth: 'month', payYear: 'year', payGroups: 'Groups', payPaidTo: 'paid to', payTrialTo: 'trial to',
  payFree: 'Give free access', payUnfree: 'Remove free access', payFreeAsk: 'Give {name} free access?', payUnfreeAsk: 'Remove free access from {name}?'
});
Object.assign(window.NJ_T.en.err, { plan_expired: 'The group’s NjangiKwat plan has ended. The president or treasurer can renew it in Setup.', payments_off: 'Payments are not switched on yet.',
  momo_xaf_only: 'MoMo and Orange Money work for groups in FCFA. Use a card.', too_fast: 'A payment was just started. Wait two minutes.', not_configured: 'Payments are not set up yet.',
  bad_phone: 'Check the phone number.', provider_error: 'The payment page could not open. Try again later.' });
Object.assign(window.NJ_T.fr, {
  planT: 'Abonnement NjangiKwat', planSt_free: 'Accès gratuit', planSt_small: 'Gratuit (petit groupe)', planSt_active: 'Payé', planSt_trial: 'Essai gratuit', planSt_grace: 'À renouveler', planSt_expired: 'Terminé', planSt_off: 'Éteint',
  planFree: 'Ce groupe a un accès gratuit à NjangiKwat.', planSmall: 'Les groupes de {n} membres ou moins utilisent NjangiKwat gratuitement.', planActive: 'Payé jusqu’au {date}.', planTrial: 'Essai gratuit jusqu’au {date}.',
  planGrace: 'L’abonnement est terminé. Tout marche encore jusqu’au {date} ; renouvelle pour continuer à lancer de nouveaux cycles.', planExpired: 'L’abonnement est terminé. Ce qui est commencé continue, mais un nouveau tirage ou cycle attend le renouvellement.',
  planWhat: 'Un seul abonnement pour tout le groupe, payé par le président ou le trésorier. Les membres ne paient jamais NjangiKwat. Vos données restent toujours, même si l’abonnement se termine.',
  planPay: 'Payer pour', planMonths1: '1 mois', planMonths3: '3 mois', planMonths12: '12 mois', planCard: 'Carte', planPhone: 'Numéro MoMo / Orange Money',
  planGo: 'Continuer vers le paiement sécurisé', planSafe: 'Tu paies sur la page sécurisée de Flutterwave. NjangiKwat ne voit jamais ton code ni ta carte.',
  planPrice: 'Prix : {price} par mois.', planAskOfficer: 'Le président ou le trésorier peut le renouveler.', planRenew: 'Renouveler',
  planOpening: 'Ouverture de la page de paiement…', planChecking: 'Vérification du paiement…', planPaidOk: 'Paiement reçu. Merci !', planPaidFail: 'Le paiement n’a pas abouti. Rien n’a été pris.',
  planPending: 'Paiement en cours de confirmation. Revérifie dans quelques minutes.', planBadPhone: 'Entre le numéro MoMo ou Orange Money, comme 6XX XX XX XX.',
  payAdminT: 'Paiements et abonnements', payOn: 'Activer les abonnements et paiements', payOnHint: 'Éteint : personne ne voit d’abonnement ni de prix, rien n’est limité. Allumé : chaque groupe commence son essai gratuit aujourd’hui.',
  payTrial: 'Essai gratuit (jours)', payGrace: 'Jours en plus après la fin', payFreeMembers: 'Gratuit pour les groupes jusqu’à (membres)', payFreeMembersHint: '0 = pas de gratuité par taille. Exemple : 5 rend gratuits les groupes de 5 ou moins.',
  payRevenue: 'Reçu', payPrices: 'Prix par monnaie', payPricesHint: 'Chaque groupe paie dans sa monnaie. Un groupe dont la monnaie n’a pas de prix ne peut pas encore payer.',
  payCurrency: 'Monnaie (3 lettres)', payMonthly: 'Prix par mois', payYearly: 'Prix pour 12 mois (facultatif)', payPriceSave: 'Enregistrer le prix', payPriceBad: 'Entre une monnaie de 3 lettres et un prix mensuel.',
  payPriceDelAsk: 'Retirer le prix en {cur} ?', payMonth: 'mois', payYear: 'an', payGroups: 'Groupes', payPaidTo: 'payé au', payTrialTo: 'essai au',
  payFree: 'Donner l’accès gratuit', payUnfree: 'Retirer l’accès gratuit', payFreeAsk: 'Donner l’accès gratuit à {name} ?', payUnfreeAsk: 'Retirer l’accès gratuit à {name} ?'
});
Object.assign(window.NJ_T.fr.err, { plan_expired: 'L’abonnement NjangiKwat du groupe est terminé. Le président ou le trésorier peut le renouveler dans Réglages.', payments_off: 'Les paiements ne sont pas encore activés.',
  momo_xaf_only: 'MoMo et Orange Money marchent pour les groupes en FCFA. Utilise une carte.', too_fast: 'Un paiement vient d’être lancé. Attends deux minutes.', not_configured: 'Les paiements ne sont pas encore configurés.',
  bad_phone: 'Vérifie le numéro.', provider_error: 'La page de paiement n’a pas pu s’ouvrir. Réessaie plus tard.' });
Object.assign(window.NJ_T.pcm, { planT: 'NjangiKwat plan', planWhat: 'One plan for the whole group; na president or treasurer di pay am. Members no di pay NjangiKwat. Your records no go loss.',
  planGo: 'Go pay for safe page', planAskOfficer: 'President or treasurer fit renew am.' });

/* ───────────── 021: how members pay contributions ───────────── */
Object.assign(window.NJ_T.en, {
  payModeT: 'How members pay', payModeDirect: 'Members pay each other (MoMo, Orange Money or cash) and record it here',
  payModePlatform: 'Members pay through NjangiKwat, straight into the group’s own account',
  payModeNotReady: 'Paying through NjangiKwat needs the group’s own payout account first. This is coming soon.',
  payModeReady: 'Money goes to: {acct}.', payModeSafe: 'NjangiKwat never holds the group’s money. You can switch back to paying each other at any time.',
  payModeDirectOn: 'Members pay each other and record it here.', payModePlatformOn: 'Members pay through NjangiKwat. The money goes straight to {acct}.',
  contribAdminT: 'Contribution payments', contribOn: 'Let groups choose to pay through NjangiKwat',
  contribOnHint: 'Off: every group pays each other, as today. On: presidents and treasurers see the choice, but a group can only pick it once its own payout account is ready.',
  contribCounts: 'Payout accounts ready: {ready} · paying through NjangiKwat: {platform} · groups: {groups}'
});
Object.assign(window.NJ_T.en.err, { contrib_off: 'Paying through NjangiKwat is not switched on yet.', payout_not_ready: 'The group’s payout account is not ready yet.' });
Object.assign(window.NJ_T.fr, {
  payModeT: 'Comment les membres paient', payModeDirect: 'Les membres se paient entre eux (MoMo, Orange Money ou espèces) et l’enregistrent ici',
  payModePlatform: 'Les membres paient via NjangiKwat, directement sur le compte du groupe',
  payModeNotReady: 'Payer via NjangiKwat demande d’abord un compte de versement au nom du groupe. Bientôt disponible.',
  payModeReady: 'L’argent va sur : {acct}.', payModeSafe: 'NjangiKwat ne garde jamais l’argent du groupe. Vous pouvez revenir aux paiements entre membres à tout moment.',
  payModeDirectOn: 'Les membres se paient entre eux et l’enregistrent ici.', payModePlatformOn: 'Les membres paient via NjangiKwat. L’argent va directement sur {acct}.',
  contribAdminT: 'Paiement des cotisations', contribOn: 'Laisser les groupes choisir de payer via NjangiKwat',
  contribOnHint: 'Éteint : chaque groupe se paie entre membres, comme aujourd’hui. Allumé : présidents et trésoriers voient le choix, mais un groupe ne peut le prendre qu’une fois son compte de versement prêt.',
  contribCounts: 'Comptes de versement prêts : {ready} · paient via NjangiKwat : {platform} · groupes : {groups}'
});
Object.assign(window.NJ_T.fr.err, { contrib_off: 'Le paiement via NjangiKwat n’est pas encore activé.', payout_not_ready: 'Le compte de versement du groupe n’est pas encore prêt.' });
Object.assign(window.NJ_T.pcm, { payModeT: 'How members di pay', payModeSafe: 'NjangiKwat no di hold group money. Una fit go back to pay each other any time.' });
