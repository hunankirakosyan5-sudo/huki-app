v2: Cloudflare Worker (worker.js) + Neon (db.sql = db/01+02+03). Живой адрес https://huki-club.hunan5.workers.dev, ветка GitHub `cloud` выкладывается сама. Neon: orange-silence-46833642.
Локально: Postgres 16 на порту 5544; bash test/fresh.sh; npx wrangler dev --port 8790 (.dev.vars); python3 test/ui.py (63 проверки).

## v107 (31.12.2026)
Название HuKi Joy, основной адрес https://hukijoy.com (Cloudflare, custom domain у Worker huki-club; workers.dev тоже работает). Баннер для печати: posterHtml в app.js; один QR: ?s=код заведения (регистрация, потом сумма чека), общий ?j=1. Имя бота меняет cron (setMyName).

## v108 (31.12.2026)
Покупка: клиент сканирует баннер (venue_checkin) или кассир сканирует QR клиента → заведение пишет сумму (offer_purchase) → подтверждает только клиент (answer_offer). Без PIN. Семья: link_make / auth_link (15 мин). Номер: phone_ok, change_phone, Telegram start=c<код>, подарок только с подтверждённым номером, вручную owner_confirm_phone, owner_link. Карта: адрес → Nominatim, venues.map_level 0..3. Вход продлевается сам. Тест на обход: test/v108.sql.

## v109 (31.12.2026)
У клиента свой пароль (мин. 6, _pass_bad), вход номер+пароль, галочка «Сохранить вход», set_my_password. Заведение само двигает метку и адрес: set_venue_place, владельцу уведомление venue_moved. Google Search Console: метатег в index.html не удалять.

## v110 (31.12.2026)
Подтверждение номера убрано (решение Унана). Telegram по желанию, для восстановления пароля. Платный тариф: решить через неделю работы с настоящими заведениями, посмотреть расход Neon.

## v111 (31.12.2026)
Клиент регистрируется номером и паролем, имя (order_gift p_name) спрашивается только при доставке; у кассы вместо имени конец номера (_who). Забыли пароль: бот ?start=reset → контакт → код 6 цифр → новый пароль, без людей, и для заведений; владельцу сети нельзя (svc_tg_forgot, svc_tg_contact r=code).
Установка: кнопка видна и на iPhone и в других браузерах, показывает шаги (installHelp). На iPhone после установки нужно войти один раз. test/install.py.

## v112 (31.12.2026)
Телефон, часы работы и сайт заведения видны клиентам (venues.phone/hours/link, set_venue_contacts; при регистрации телефон обязателен). Реклама: таблица ads, места 'home' (главный экран) и 'gift' (вкладка подарков), ставит и выключает владелец (экран o_ads, кнопка на главной владельца), ads_list / ad_click. Нажатие на рекламу открывает окно заведения с картой, адресом, телефоном, кнопкой «Позвонить». db/04_ads.sql уже применён к Neon. Проверки: test/v112.sql, test/ui.py (135).
