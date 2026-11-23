-- M6: one starter contract template per shoot type (CT-01). Clause text is a placeholder for the
-- founders' lawyer to review before launch [D14] — the app supplies the mechanics, not the
-- wording. Merge fields: {{studio_legal_name}} {{client_name}} {{company_name}} {{booking_no}}
-- {{shoot_date}} {{shoot_time}} {{shoot_type_label}} {{package_rate}} {{advance_amount}}
-- {{overtime_rate}}.
insert into public.contract_templates (shoot_type, version, title, body) values
('still', 1, 'Still Photography Agreement', 'This agreement is between {{studio_legal_name}} ("Studio") and {{company_name}} / {{client_name}} ("Client") for booking {{booking_no}}, a {{shoot_type_label}} shoot on {{shoot_date}} during {{shoot_time}}.

1. Package charge: {{package_rate}}. Advance payable on confirmation: {{advance_amount}}.
2. Overtime beyond the booked slot is billed at {{overtime_rate}} per block, after a grace period, per Studio policy.
3. Damage and liability: the Client is responsible for any damage to Studio property, fixtures or equipment during the shoot, beyond normal wear.
4. Cancellation and refund: governed by the Studio''s published cancellation policy, communicated at the time of booking.
5. Clean-up: the Client''s production is responsible for leaving the set in its original condition.
6. Fire safety: any open flame, smoke or haze effects must be declared in advance and approved by the Studio.
7. Smoking and alcohol: smoking is not permitted indoors; alcohol on set requires prior Studio approval and the Client''s own permit where applicable.
8. Permits: the Client''s production holds all permits required for this shoot (model releases, usage/music licences, and any location, alcohol or props permits), as tracked in the Studio''s permit checklist for this booking.
9. Force majeure: neither party is liable for delay or failure due to causes beyond reasonable control.
10. Governing law: the courts of [CITY] have exclusive jurisdiction.

[Template only — clause wording and any stamp duty requirement must be reviewed by a lawyer before use.]'),

('video', 1, 'Video Production Agreement', 'This agreement is between {{studio_legal_name}} ("Studio") and {{company_name}} / {{client_name}} ("Client") for booking {{booking_no}}, a {{shoot_type_label}} shoot on {{shoot_date}} during {{shoot_time}}.

1. Package charge: {{package_rate}}. Advance payable on confirmation: {{advance_amount}}.
2. Overtime beyond the booked slot is billed at {{overtime_rate}} per block, after a grace period, per Studio policy.
3. Damage and liability: the Client is responsible for any damage to Studio property, fixtures, backdrops or equipment during the shoot, beyond normal wear.
4. Cancellation and refund: governed by the Studio''s published cancellation policy, communicated at the time of booking.
5. Clean-up: the Client''s production is responsible for leaving the set in its original condition, including any set dressing brought in for the shoot.
6. Fire safety: any open flame, smoke or haze effects must be declared in advance and approved by the Studio.
7. Smoking and alcohol: smoking is not permitted indoors; alcohol on set requires prior Studio approval and the Client''s own permit where applicable.
8. Permits: the Client''s production holds all permits required for this shoot (model/talent releases, usage/music licences, and any location, alcohol or props permits), as tracked in the Studio''s permit checklist for this booking.
9. Force majeure: neither party is liable for delay or failure due to causes beyond reasonable control.
10. Governing law: the courts of [CITY] have exclusive jurisdiction.

[Template only — clause wording and any stamp duty requirement must be reviewed by a lawyer before use.]'),

('video_stills', 1, 'Video + Stills Agreement', 'This agreement is between {{studio_legal_name}} ("Studio") and {{company_name}} / {{client_name}} ("Client") for booking {{booking_no}}, a {{shoot_type_label}} shoot on {{shoot_date}} during {{shoot_time}}.

1. Package charge: {{package_rate}}. Advance payable on confirmation: {{advance_amount}}.
2. Overtime beyond the booked slot is billed at {{overtime_rate}} per block, after a grace period, per Studio policy.
3. Damage and liability: the Client is responsible for any damage to Studio property, fixtures or equipment during the shoot, beyond normal wear.
4. Cancellation and refund: governed by the Studio''s published cancellation policy, communicated at the time of booking.
5. Clean-up: the Client''s production is responsible for leaving the set in its original condition.
6. Fire safety: any open flame, smoke or haze effects must be declared in advance and approved by the Studio.
7. Smoking and alcohol: smoking is not permitted indoors; alcohol on set requires prior Studio approval and the Client''s own permit where applicable.
8. Permits: the Client''s production holds all permits required for this shoot (model releases, usage/music licences, and any location, alcohol or props permits), as tracked in the Studio''s permit checklist for this booking.
9. Force majeure: neither party is liable for delay or failure due to causes beyond reasonable control.
10. Governing law: the courts of [CITY] have exclusive jurisdiction.

[Template only — clause wording and any stamp duty requirement must be reviewed by a lawyer before use.]'),

('podcast', 1, 'Podcast / Interview Agreement', 'This agreement is between {{studio_legal_name}} ("Studio") and {{company_name}} / {{client_name}} ("Client") for booking {{booking_no}}, a {{shoot_type_label}} session on {{shoot_date}} during {{shoot_time}}.

1. Package charge: {{package_rate}}. Advance payable on confirmation: {{advance_amount}}.
2. Overtime beyond the booked slot is billed at {{overtime_rate}} per block, after a grace period, per Studio policy.
3. Damage and liability: the Client is responsible for any damage to Studio property, fixtures or equipment during the session, beyond normal wear.
4. Cancellation and refund: governed by the Studio''s published cancellation policy, communicated at the time of booking.
5. Clean-up: the Client is responsible for leaving the set in its original condition.
6. Recording and release: the Client confirms all guests/speakers have agreed to being recorded and to the intended use of the recording.
7. Smoking and alcohol: smoking is not permitted indoors; alcohol requires prior Studio approval.
8. Permits: the Client holds any usage/music licences needed for the recording, as tracked in the Studio''s permit checklist for this booking.
9. Force majeure: neither party is liable for delay or failure due to causes beyond reasonable control.
10. Governing law: the courts of [CITY] have exclusive jurisdiction.

[Template only — clause wording and any stamp duty requirement must be reviewed by a lawyer before use.]'),

('other', 1, 'General Studio Hire Agreement', 'This agreement is between {{studio_legal_name}} ("Studio") and {{company_name}} / {{client_name}} ("Client") for booking {{booking_no}} on {{shoot_date}} during {{shoot_time}}.

1. Package charge: {{package_rate}}. Advance payable on confirmation: {{advance_amount}}.
2. Overtime beyond the booked slot is billed at {{overtime_rate}} per block, after a grace period, per Studio policy.
3. Damage and liability: the Client is responsible for any damage to Studio property, fixtures or equipment during the booking, beyond normal wear.
4. Cancellation and refund: governed by the Studio''s published cancellation policy, communicated at the time of booking.
5. Clean-up: the Client is responsible for leaving the set in its original condition.
6. Fire safety: any open flame, smoke or haze effects must be declared in advance and approved by the Studio.
7. Smoking and alcohol: smoking is not permitted indoors; alcohol requires prior Studio approval and the Client''s own permit where applicable.
8. Permits: the Client holds all permits required for this booking, as tracked in the Studio''s permit checklist for it.
9. Force majeure: neither party is liable for delay or failure due to causes beyond reasonable control.
10. Governing law: the courts of [CITY] have exclusive jurisdiction.

[Template only — clause wording and any stamp duty requirement must be reviewed by a lawyer before use.]')
on conflict (shoot_type, version) do nothing;
