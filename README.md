<a name="top"></a>
<p align="center"><img src="screenshots/catalog-logo.png" width="420" alt="Save Sync Catalog logo"></p>
<h1 align="center">Save Sync Catalog</h1>
<p align="center">Создавайте и сравнивайте сборники ретроигр из локальных папок, ZIP-архивов и публичных источников, делитесь подборками и отслеживайте обновления.</p>

<p align="center">
  <img src="https://img.shields.io/badge/%D0%98%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8-%D0%AF%D0%BD%D0%B4%D0%B5%D0%BA%D1%81%20%D0%94%D0%B8%D1%81%D0%BA%20%7C%20Internet%20Archive%20%7C%20MEGA%20%7C%20GitHub-blue?style=flat-square" alt="Источники: Яндекс Диск и Internet Archive, MEGA, GitHub">
  <img src="https://img.shields.io/badge/%D0%A1%20%D1%83%D1%81%D1%82%D1%80%D0%BE%D0%B9%D1%81%D1%82%D0%B2%D0%B0-%D0%9F%D0%B0%D0%BF%D0%BA%D0%B0%20%7C%20ZIP-orange?style=flat-square" alt="С устройства: папка или ZIP">
</p>

<p align="center">
  <a href="https://1dex6.github.io/save-sync-catalog/"><img src="https://img.shields.io/badge/%D0%9E%D1%82%D0%BA%D1%80%D1%8B%D1%82%D1%8C-Save%20Sync%20Catalog-8957E5?style=for-the-badge&amp;logo=github" alt="Открыть Save Sync Catalog"></a>
</p>

<p align="center"><strong>RU</strong> · <a href="#english">English ↓</a></p>

<p align="center">
  <a href="#ru-features">Возможности</a> · <a href="#ru-screenshots">Скриншоты</a> · <a href="#ru-sources">Источники</a> · <a href="#ru-systems">Системы</a> · <a href="#ru-usage">Как пользоваться</a> · <a href="#ru-compare">Сравнение</a> · <a href="#ru-watch">Мои сборники</a><br>
  <a href="#ru-playlists">Подборки</a> · <a href="#ru-share">Поделиться</a> · <a href="#ru-download">Скачивание</a> · <a href="#ru-app">Установка</a> · <a href="#ru-gamelist">Свой сборник</a> · <a href="#ru-faq">Помощь</a>
</p>

<a name="ru-features"></a>

## Возможности

**Save Sync Catalog** — веб-сервис для создания собственной библиотеки ретроигр из готовых сборников.

Откройте сборник по публичной ссылке, из папки или ZIP-архива на устройстве. Отметьте нужные игры, выберите медиафайлы и укажите свою систему.

Сравнивайте сборники между собой или с играми на устройстве, чтобы находить отсутствующие игры, новые версии и отличающиеся файлы.

**Сервис подготовит выбранные игры и медиафайлы с учётом особенностей вашей системы. Если система использует игровой список, сервис создаст его только для выбранных игр и укажет пути к ROM и медиафайлам.**

Скачать сборник можно одним ZIP-архивом или по отдельным файлам. В архиве уже есть нужная структура папок. При скачивании по файлам разложите их по папкам вручную.

В исходном сборнике `gamelist.xml` необязателен. Каталог работает в браузере на компьютере, телефоне и планшете без установки и регистрации.

- **Сборник** — источник игр, например папка на устройстве, папка на Яндекс Диске или ZIP. Для онлайн-сборника сохраните ссылку в закладках, чтобы следить за обновлениями.
- **Подборка** — ваш список игр из одного или нескольких сборников. Добавляйте игры звёздочкой и делитесь списком по ссылке или через JSON.

Для синхронизации игровых сохранений между устройствами используйте [Save Sync](https://github.com/1DeX6/save-sync).

<a name="ru-screenshots"></a>

## Скриншоты

![Каталог NES с панелью выбранных игр в тёмной теме](screenshots/catalog.jpg)

<details>
<summary>Главная, карточка игры и окно скачивания</summary>

**Открытие сборника**

![Главная страница в светлой теме с полем ссылки и кнопкой открытия ZIP](screenshots/web.jpg)

**Карточка игры и руководство**

![Карточка Blackthorne с изображением, описанием и кнопками открытия и скачивания руководства](screenshots/rom.jpg)

**Выбор системы и медиа для скачивания**

![Окно скачивания в тёмной теме с выбором Batocera и типов медиа](screenshots/download.jpg)

</details>

<a name="ru-sources"></a>

## Поддерживаемые источники

| Источник | Что открыть |
| --- | --- |
| Яндекс Диск | Публичную папку, папку отдельной системы или ZIP. Если каталог распознает несколько систем, он предложит выбор. |
| Internet Archive | Страницу сборника вида `https://archive.org/details/идентификатор`. Игры, списки и медиа могут находиться в разных ZIP. Нужен открытый доступ к файлам. |
| MEGA | Публичную ссылку на отдельный ZIP вида `https://mega.nz/file/…#…`. Скопируйте её целиком, включая ключ после `#`. |
| GitHub | Ссылку на ZIP публичной ветки или тега с путём `/archive/refs/heads/…zip` или `/archive/refs/tags/…zip`. |
| Прямой HTTPS-адрес | Ссылку на ZIP. Сервер должен разрешать браузеру читать файл с другого сайта и запрашивать отдельные части архива (CORS и HTTP Range). |
| Папка или ZIP на устройстве | Нажмите **«Открыть с устройства»** и выберите **«Открыть папку»** или **«Открыть ZIP»**. Также можно перетащить папку или архив в блок открытия сборника. |

Упаковывать папку в ZIP не нужно. Можно выбрать папку одной системы, например `nes`, или общую папку `roms`. Если браузер попросит подтвердить доступ к файлам, проверьте, что выбрана нужная папка. Каталог читает файлы локально и не отправляет их на сервер. Если браузер не поддерживает выбор папок, кнопка сразу откроет выбор ZIP.

**Можно без `gamelist.xml`.** В этом случае каталог определяет игры по расширениям, берёт названия из имён файлов и ищет подходящие изображения. Описания и фильтры зависят от содержимого сборника.

<a name="ru-systems"></a>

## Поддерживаемые системы

| Система для скачивания | Что будет в архиве |
| --- | --- |
| Batocera, KNULLI, RetroBat, RetroPie, ROCKNIX, ArkOS / dArkOS, AmberELEC, EmuELEC | `gamelist.xml` и выбранные медиа в формате для этой системы. Распакуйте архив в папку нужной консоли. |
| Recalbox до 10.1 | `gamelist.xml`, основное изображение, миниатюра и видео, если они выбраны. |
| Recalbox 10.1 | `gamelist.xml` с полями для основного изображения, обложки, логотипа, видео, PDF-руководств, карт и подсказок. |
| OnionOS | `miyoogamelist.xml`, PNG-обложки в `Imgs/` и PDF-руководства в `Manuals/`. |
| spruceOS 4.x | `miyoogamelist.xml` и PNG-обложки в `Imgs/`. Раскладка сверена с кодом spruceOS 4.7.0. |
| NextUI | Игры в папке системы, PNG-обложки в `.media/`. XML не нужен. Распакуйте в папку консоли с тегом эмулятора, например `Roms/Super Nintendo (SFC)`. |
| muOS | Игры в `ROMS/`, обложки, скриншоты, описания и TXT-руководства в `MUOS/info/catalogue/`. Выберите папку каталога для своей системы и распакуйте ZIP в корень карты. XML не нужен. |
| Без привязки к системе | `gamelist.xml` с исходными полями и любые распознанные медиа на выбор. |

Для OnionOS, spruceOS и Recalbox распакуйте архив в папку нужной консоли, сохранив структуру папок. Если там уже есть игровой список, сделайте его резервную копию перед заменой. Новый список содержит только выбранные игры.

<a name="ru-usage"></a>

## Как пользоваться

1. [Откройте каталог](https://1dex6.github.io/save-sync-catalog/). Вставьте ссылку и нажмите **«Открыть»** или нажмите **«Открыть с устройства»** для выбора папки или ZIP. Если доступно несколько систем или списков, выберите нужный. Кнопка **«Сменить систему»** возвращает к выбору, когда он доступен.
2. Найдите игру по названию или файлу. После поиска расположены сортировка и доступные фильтры по жанру, числу игроков и языку. Переключайтесь между списком и плитками.
3. Откройте карточку игры. Изображения можно развернуть и листать свайпом или стрелками. Значок книги открывает руководство, если оно есть.
4. Отметьте игры для [скачивания](#ru-download) или нажмите звезду, чтобы добавить их в [подборку](#ru-playlists).

При повторном открытии сборника список начинается сверху. Сортировка сохраняется для каждого сборника. При обновлении открытого списка каталог старается сохранить позицию и фильтры.

<a name="ru-compare"></a>

## Сравнение сборников

Откройте сборник и нажмите **«Сравнить»**. Его можно сравнить с другим сохранённым сборником, сборником по публичной ссылке, папкой с играми или ZIP-архивом на устройстве. Также можно выбрать готовый список игр: `gamelist.xml`, `miyoogamelist.xml`, `gamelist.zip`, `map.txt` или TXT из NextUI.

Каталог покажет:

- игры, которых нет во втором сборнике, списке, папке или архиве;
- игры, присутствующие в обоих наборах;
- более новые версии и отличающиеся файлы;
- игры, присутствующие только во втором наборе.

Используйте фильтры результатов сравнения, чтобы выбрать отсутствующие или отличающиеся игры и скачать их.

Сопоставление выполняется по путям ROM. Файлы с разными обозначениями региона или языка в имени считаются разными играми. Для сравнения версий учитываются явно указанные обозначения в имени файла, например `v1.0` и `v1.1`. При наличии метаданных учитываются размер и контрольные суммы. Каталог не скачивает содержимое ROM для сравнения, поэтому совпадение путей не гарантирует идентичности файлов.

<a name="ru-watch"></a>

## Мои сборники и уведомления

В сборнике по ссылке нажмите **«Сохранить сборник»**. На главной странице появится закладка. Лупа рядом с «Мои сборники» ищет игры по сохранённым спискам. Если поиск ещё не находит игры, нажмите **«Проверить все сборники»**, чтобы заполнить индекс.

**Колокольчик показывает количество новых и изменённых игр.** Нажмите на счётчик в сборнике, чтобы отфильтровать игры. Нажатие **«Сбросить отметки»** подтверждает текущий список для следующих сравнений.

- В настройках закладки можно переименовать сборник, посмотреть время последней успешной проверки или нажать **«Проверить сейчас»**.
- Автопроверка по умолчанию отключена. Доступны интервалы в 1, 7 и 30 дней. Для системных уведомлений включите **«Уведомления браузера»** и дайте разрешение. Колокольчик работает и без него.
- При неполной проверке архивов с играми каталог сохраняет последний подтверждённый список. Если закладка создана при сбое, первая полная проверка станет исходной точкой.

<details>
<summary>Что именно сравнивается</summary>

При наличии XML каталог сравнивает записи списка. Замена ROM без изменения записи может остаться незамеченной. Без XML учитываются путь, размер и доступная контрольная сумма основного файла. Локальные папки и ZIP не проверяются автоматически. Чтобы увидеть изменения, откройте их заново.

</details>

<a name="ru-playlists"></a>

## Мои подборки

Нажмите звезду в карточке игры или на нижней панели после выбора нескольких игр. Создайте подборку, например «Хочу пройти», или добавьте игры в существующую. Звезда рядом с названием игры означает, что она уже есть хотя бы в одной подборке.

В подборке можно искать игры, фильтровать их по исходному сборнику и скачивать по одной. Крестик убирает игру только из этой подборки. В настройках можно изменить название или удалить подборку. После перезапуска браузера для локальной игры снова выберите исходную папку или ZIP.

**Описание и личные заметки.** При создании или редактировании закладки или подборки раскройте **«Описание»**. По умолчанию текст виден под названием и передаётся через **«Поделиться»**. Чтобы оставить личную заметку, отключите **«Показывать описание на странице»**. При экспорте для переноса в другой браузер в JSON попадут и скрытые описания.

**Перенос между браузерами.** На главной странице нажмите значок книг рядом с «Мои сборники». Закладки и подборки экспортируются в отдельные JSON-файлы. Выберите нужные записи. На другом устройстве нажмите **«Импорт»** и укажите файл. При импорте одноимённые подборки объединяются. JSON содержит ссылки и пути, сами игры в него не входят. Разрешение на уведомления выдаётся на каждом устройстве отдельно.

<a name="ru-share"></a>

## Как поделиться

Нажмите значок ссылки в сборнике, карточке игры или подборке. Ссылку можно открыть в браузере или вставить в поле «Публичная ссылка» в установленном приложении. Если игра исчезла или её файл переименовали, откроется сам сборник.

- **Сборник и игра.** Каталог передаёт уже опубликованный адрес и сведения для открытия выбранного списка. Права доступа на Диске не меняются. Получателю будет виден адрес источника.
- **Небольшая подборка.** Если сжатые данные помещаются в ссылку до 2000 символов, можно сразу скопировать её. Получатель подтверждает сохранение отдельной копии. Одноимённая подборка остаётся на месте.
- **Большая подборка.** Если список игр не помещается в ссылку, в окне «Поделиться» нажмите **«Скачать JSON»** и отправьте файл получателю, например в мессенджере. Получатель сможет открыть каталог, нажать значок книг рядом с «Мои сборники» и выбрать **«Импорт»**. В файле хранятся ссылки на сборники и пути к играм. Сами игры скачиваются отдельно. Если файл больше 8 МБ, разделите подборку на несколько частей.
- **Локальные папки и ZIP.** Каталог не публикует локальные файлы. Подборку с локальными играми можно передать в JSON. Получателю понадобится такая же папка или ZIP.

<details>
<summary>Как передать большую подборку по ссылке вместо файла</summary>

Если все игры в подборке взяты из онлайн-сборников, можно разместить на Яндекс Диске только скачанный JSON. Загружать игры не нужно.

1. Загрузите JSON на Яндекс Диск и скопируйте публичную ссылку на этот файл.
2. В окне «Поделиться» откройте раздел «Ссылка на опубликованный JSON», вставьте ссылку и нажмите **«Создать ссылку»**.
3. Отправьте получателю ссылку, которую создал каталог.

По этой ссылке каталог прочитает список игр из JSON. Если вы обновите файл на Диске, получателю нужно будет снова открыть ссылку. Сохранённая копия сама не обновится.

</details>

<a name="ru-download"></a>

## Скачивание игр и медиа

**Для одной системы** отметьте игры в сборнике, нажмите **«Скачать»**, выберите профиль и нужные медиа. **«Скачать ZIP»** сохраняет структуру папок. В режиме **«По файлам»** разместите файлы вручную. Формат ROM сохраняется.

Нижняя панель показывает известный размер выбранных ROM. Окно скачивания дополнительно учитывает связанные диски и выбранные медиа. Знак ≥ означает, что известна только нижняя граница. Итоговый размер ZIP может отличаться.

### Вся подборка для NextUI

1. Откройте подборку и нажмите **«Скачать для NextUI»**. В ZIP войдёт вся подборка, включая игры из других систем и скрытые фильтром.
2. Проверьте имена папок внутри `Roms` на карте памяти, включая теги эмуляторов. При необходимости отключите обложки и выберите исходные папки или ZIP.
3. Нажмите **«Скачать ZIP»**. Проверьте совпадающие имена файлов перед распаковкой в корень карты памяти.

Пример содержимого архива для подборки «Хочу пройти» с одной игрой и обложкой

```
Roms/Super Nintendo (SFC)/Game.sfc
Roms/Super Nintendo (SFC)/.media/Game.png
Collections/Хочу пройти.txt
```

Строка `/Roms/Super Nintendo (SFC)/Game.sfc` в TXT указывает на игру внутри архива. Каталог формирует этот файл автоматически. Для многодисковой игры с плейлистом в TXT записывается путь к `.m3u`. При обычном скачивании игр из сборника с профилем NextUI архив предназначен для папки одной консоли.

### Отдельные медиа muOS

ZIP с папкой `MUOS/info/catalogue/` можно открыть и без ROM. Выберите систему и скачайте имеющиеся обложки, превью или описания. Такие записи нельзя включить в игровой ZIP для NextUI без самих ROM.

<a name="ru-app"></a>

## Установка приложения

Save Sync Catalog работает в браузере без регистрации. Чтобы запускать каталог в отдельном окне с рабочего стола или главного экрана, откройте меню браузера и выберите **«Установить приложение»**. На телефоне этот пункт может находиться в меню **«Добавить на главный экран»**. Название и доступность команды зависят от браузера.

Если выбранный интервал уже прошёл, каталог проверит закладки при запуске, возвращении на вкладку или во время работы. После установки веб-приложения (PWA) некоторые браузеры позволяют проверять сборники и при закрытом каталоге. **Время фоновой проверки определяет браузер**, поэтому уведомление может прийти позже выбранного срока.

Закладки, подборки и настройки хранятся в текущем браузере. При очистке данных сайта они удаляются.

<a name="ru-gamelist"></a>

## Как подготовить свой сборник

Для описаний и дополнительных фильтров подготовьте файл `gamelist.xml` в формате EmulationStation. Сохраните его в UTF-8 в папке системы, в том числе внутри ZIP. Для каждой игры добавьте запись `<game>` внутри `<gameList>`. Обязателен путь к игре (`<path>`). Название (`<name>`), обложка (`<image>`) и описание (`<desc>`) необязательны.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<gameList>
  <game>
    <path>./Example.nes</path>
    <name>Example Game</name>
    <image>./media/Example.png</image>
  </game>
</gameList>
```

В этом примере `Example.nes` лежит рядом с `gamelist.xml`, а `Example.png` — в подпапке `media`. Указывайте пути относительно папки, где лежит XML, без внешних ссылок, абсолютных путей и переходов через `../`. Для игры с несколькими дисками укажите в `<path>` её плейлист (например, `./Example.m3u`) и положите в сборник все файлы, на которые он ссылается.

Без XML каталог ищет ROM по расширениям, а медиа — по совпадающим именам, например `Sonic.md` и `images/Sonic.png`. ZIP внутри папки с играми может быть отдельной игрой. Для точных названий, нестандартных файлов и спорных совпадений используйте XML. Проверка без XML учитывает путь, размер и доступную контрольную сумму основного файла.

<details>
<summary>Другие варианты структуры сборника</summary>

- **Recalbox.** Поддерживается `gamelist.zip` с файлом `gamelist.xml` в корне. Лимиты для списка — 32 МиБ в архиве и 64 МиБ после распаковки. При наличии нескольких вариантов в одной папке приоритет у `gamelist.xml`, затем у `miyoogamelist.xml`, затем у `gamelist.zip`.
- **Отдельные списки.** Откройте общую папку или ZIP, где рядом с `roms/nes/` есть `gamelists/nes/gamelist.xml` или `.emulationstation/gamelists/nes/gamelist.xml`. Названия папок системы должны совпадать. Если есть XML, состав игр по-прежнему определяет список.
- **NextUI.** Без XML каталог читает `map.txt` в папке игр. Отделяйте имя файла с расширением от названия игры одним знаком табуляции. Точка в начале названия скрывает запись. Для `Game.sfc` подойдёт обложка `.media/Game.png`.
- **Импорт NextUI Collections.** Откройте общую папку с `Roms/` и `Collections/`. Если каталог найдёт подходящий TXT, под списком появится раздел **NextUI Collections**. Выберите TXT из сборника или с устройства. Каждая строка должна содержать путь вида `/Roms/SNES (SFC)/Game.sfc`. Перед импортом проверьте число совпадений.
- **muOS.** Откройте общую папку с `ROMS/<система>/` и `MUOS/info/catalogue/<система>/`. Без XML каталог сопоставляет по имени ROM обложки из `box`, скриншоты из `preview`, описания из `text` и руководства из `manual`. Названия папок системы могут совпадать буквально. Поддерживаются и некоторые сокращения, например `SNES` для `Nintendo SNES - SFC`. При совпадении имён нескольких ROM общие медиа muOS не назначаются.
- **Дополнительные медиа.** Для локальных папок, ZIP и Internet Archive каталог также ищет недостающие поля медиа в XML по именам файлов, включая `Game-thumb.png` и `Game-snap.png`. Уже указанные поля сохраняются.

</details>

<a name="ru-faq"></a>

## Если что-то не получается

| Ситуация | Что сделать |
| --- | --- |
| Не открывается ZIP по ссылке | Если сервер запрещает чтение по частям, скачайте ZIP самостоятельно и откройте с устройства. Для MEGA проверьте наличие ключа после `#`. |
| На Яндекс Диске слишком много папок | Укажите ссылку на отдельную систему. За один обход каталог проверяет до 350 папок. |
| Видна только часть игр | Проверьте доступность указанных архивов и нажмите **«Обновить»**. В текущей вкладке каталог может повторно использовать списки файлов неизменённых ZIP. Ручное обновление запрашивает их заново. |
| Нет описаний или фильтров | Проверьте наличие данных в игровом списке. Имена ROM сами по себе не сообщают жанр или число игроков. |
| Не хватает диска или медиа | Проверьте пути. При обычном скачивании снимите отметку с проблемной игры или медиа. Для подборки NextUI можно отключить обложки. |
| ZIP слишком велик для браузера | Для обычной загрузки выберите **«По файлам»**. Для NextUI создайте подборку меньшего размера. |
| После очистки браузера исчезли закладки | Импортируйте сохранённый JSON. Экспортируйте закладки и подборки до очистки данных сайта. |

[↑ К началу](#top)

---

<a name="english"></a>
<p align="center"><img src="screenshots/catalog-logo.png" width="420" alt="Save Sync Catalog logo"></p>
<h1 align="center">Save Sync Catalog</h1>
<p align="center">Build and compare retro game collections from local folders, ZIP archives and public sources, share playlists and track updates.</p>

<p align="center">
  <img src="https://img.shields.io/badge/Sources-Yandex%20Disk%20%7C%20Internet%20Archive%20%7C%20MEGA%20%7C%20GitHub-blue?style=flat-square" alt="Sources: Yandex Disk and Internet Archive, MEGA, GitHub">
  <img src="https://img.shields.io/badge/On%20device-Folder%20%7C%20ZIP-orange?style=flat-square" alt="On device: folder or ZIP">
</p>

<p align="center">
  <a href="https://1dex6.github.io/save-sync-catalog/"><img src="https://img.shields.io/badge/Open-Save%20Sync%20Catalog-8957E5?style=for-the-badge&amp;logo=github" alt="Open Save Sync Catalog"></a>
</p>

<p align="center"><a href="#top">Русский ↑</a> · <strong>EN</strong></p>

<p align="center">
  <a href="#en-features">Features</a> · <a href="#en-screenshots">Screenshots</a> · <a href="#en-sources">Sources</a> · <a href="#en-systems">Systems</a> · <a href="#en-usage">Getting started</a> · <a href="#en-compare">Comparison</a> · <a href="#en-watch">Bookmarks</a><br>
  <a href="#en-playlists">Playlists</a> · <a href="#en-share">Sharing</a> · <a href="#en-download">Downloads</a> · <a href="#en-app">Install</a> · <a href="#en-gamelist">Prepare a collection</a> · <a href="#en-faq">Help</a>
</p>

<a name="en-features"></a>

## Features

**Save Sync Catalog** is a web app for building your own retro game library from existing collections.

Open a public collection link or choose a folder or ZIP file on your device. Select the games and media you want, then choose your target system.

Compare collections with one another or with games on your device to find missing games, newer versions and files that differ.

**The catalog prepares the selected games and media for your system. If your system uses a game list, the catalog creates one with just the selected games and the paths to their ROMs and media.**

Download the collection as a single ZIP archive or as individual files. The ZIP includes the folder structure your system expects. If you download individual files, place them in the appropriate folders manually.

The source collection doesn’t need a `gamelist.xml` file. The catalog runs in your browser on a computer, phone or tablet without installation or registration.

- A **collection** is a source of games, such as a local folder, a Yandex Disk folder or a ZIP. Bookmark an online collection to track changes.
- A **playlist** is your own selection of games from one or more collections. Use the star to add games and share the list by link or JSON.

To sync game saves across devices, use [Save Sync](https://github.com/1DeX6/save-sync).

<a name="en-screenshots"></a>

## Screenshots

![NES catalog with the game selection bar in dark mode](screenshots/catalog-en.jpg)

<details>
<summary>Home, game details, and download options</summary>

**Opening a collection**

![Light-mode home page with a link field and the local ZIP button](screenshots/web-en.jpg)

**Game details and manual**

![Blackthorne details with artwork, a description, and manual controls](screenshots/rom-en.jpg)

**Choose a system and media to download**

![Dark-mode download dialog with Batocera and media options](screenshots/download-en.jpg)

</details>

<a name="en-sources"></a>

## Supported sources

| Source | What to open |
| --- | --- |
| Yandex Disk | A public folder, a single system folder or a ZIP. When the catalog recognizes multiple systems, it offers a choice. |
| Internet Archive | An item page such as `https://archive.org/details/identifier`. Games, lists and media may be in separate ZIPs. The files must be publicly accessible. |
| MEGA | A public link to a single ZIP in the form `https://mega.nz/file/…#…`. Include the key after `#`. |
| GitHub | A public branch or tag ZIP link with `/archive/refs/heads/…zip` or `/archive/refs/tags/…zip` in its path. |
| Direct HTTPS link | A ZIP URL. The host must allow cross-origin access and partial reads (CORS and HTTP Range). |
| Local folder or ZIP | Click **Open from device**, then **Open folder** or **Open ZIP**. You can also drag a folder or ZIP onto the collection opening area. |

You can open a single system folder such as `nes` or the entire `roms` folder without creating a ZIP. If your browser asks for access to the files, check the selected folder before confirming. The catalog reads files locally without uploading them. Browsers without folder selection open the ZIP picker directly.

**A `gamelist.xml` file is optional.** Without one, the catalog recognizes games by extension, uses ROM filenames as titles and looks for matching images. Descriptions and filters depend on the data available.

<a name="en-systems"></a>

## Supported systems

| Download for | What's in the archive |
| --- | --- |
| Batocera, KNULLI, RetroBat, RetroPie, ROCKNIX, ArkOS / dArkOS, AmberELEC, EmuELEC | `gamelist.xml` and selected media in the format for that system. Extract the archive into the ROM folder for the relevant console. |
| Recalbox before 10.1 | `gamelist.xml` with the main image, thumbnail, and video if selected. |
| Recalbox 10.1 | `gamelist.xml` with fields for the main image, cover, logo, video, PDF manuals, maps, and tips. |
| OnionOS | `miyoogamelist.xml`, PNG covers in `Imgs/`, and PDF manuals in `Manuals/`. |
| spruceOS 4.x | `miyoogamelist.xml` and PNG covers in `Imgs/`. The layout was checked against the spruceOS 4.7.0 source. |
| NextUI | Games in the system folder and PNG covers in `.media/`. No XML is required. Extract into a ROM folder tagged for the emulator, such as `Roms/Super Nintendo (SFC)`. |
| muOS | Games in `ROMS/`, covers, screenshots, descriptions, and TXT manuals in `MUOS/info/catalogue/`. Choose the catalogue folder for your system and extract the ZIP to the root of the card. No XML is needed. |
| No specific system | `gamelist.xml` with the original fields and any recognized media you select. |

For OnionOS, spruceOS, and Recalbox, extract the archive into the ROM folder for the relevant console and keep the folder structure intact. Back up any existing game list before replacing it. The new list only contains the games you selected.

<a name="en-usage"></a>

## How to use it

1. [Open the catalog](https://1dex6.github.io/save-sync-catalog/). Paste a link and click **Open**, or click **Open from device** to choose a folder or ZIP. If prompted, select a system or game list. Use **Switch system** to return to the chooser when available.
2. Search by title or filename. Sorting follows the search field. Genre, player count and language filters appear when the collection provides that information. Switch between list and grid views.
3. Open a game to see its details. Expand an image and swipe or use the arrow keys to browse. The book icon opens the manual when available.
4. Select games to [download](#en-download) or use the star to add them to a [playlist](#en-playlists).

Reopening a collection starts at the top. The catalog remembers the sort order for each collection. Refreshing an open collection attempts to preserve the current position and filters.

<a name="en-compare"></a>

## Comparing collections

Open a collection and click **Compare**. Compare it with another bookmarked collection, a collection by public link, a local game folder or a ZIP archive. You can also choose an existing game list: `gamelist.xml`, `miyoogamelist.xml`, `gamelist.zip`, `map.txt` or a NextUI TXT list.

The catalog shows:

- games missing from the second collection, list, folder or archive;
- games present in both sets;
- newer versions and files that differ;
- games found only in the second set.

Use the comparison filters to select missing or different games and download them.

Games are matched by ROM paths. Files with different region or language tags in their names are treated as separate games. Version comparison uses explicit filename tags such as `v1.0` and `v1.1`. File sizes and checksums are compared when available. The catalog does not download ROM contents for comparison, so matching paths do not guarantee identical files.

<a name="en-watch"></a>

## My collections and notifications

Open a collection by link and click **Save collection**. It appears on the home page. The magnifying glass beside **My collections** searches saved game lists. If games are missing from search results, run **Check all collections** to populate the index.

**The bell shows the number of new and changed games.** Click a change count in the collection to filter the games. **Mark seen** accepts the current list as the baseline for future checks.

- In bookmark settings, rename the collection, view the last successful check or click **Check now**.
- Automatic checks are off by default. Choose daily, every 7 days or every 30 days. To receive system alerts, turn on **Browser notifications** and grant permission. The bell works without permission.
- If a check of game archives is incomplete, the catalog keeps the last confirmed list. For a bookmark saved during an outage, the first complete check establishes the baseline.

<details>
<summary>What the catalog compares</summary>

With XML, the catalog compares game list entries. Replacing a ROM without changing its entry may go unnoticed. Without XML, checks use the main file’s path, size and checksum when available. Local folders and ZIPs are not checked automatically. Reopen them to see changes.

</details>

<a name="en-playlists"></a>

## My playlists

Click the star in a game’s details or on the bottom bar after selecting several games. Create a playlist or add games to an existing one. A star beside a game title means it belongs to at least one playlist.

Search a playlist, filter by source collection or download individual games. The × button removes the game from that playlist only. Open settings to rename or delete the playlist. For local games, select the original folder or ZIP again after restarting the browser.

**Descriptions and private notes.** Expand **Description** when creating or editing a bookmark or playlist. By default, the text appears below the title and is included when you use **Share**. Turn off **Show description on the page** to keep a private note. JSON backups for browser transfers include hidden descriptions too.

**Moving to another browser.** Click the books icon beside **My collections** on the home page. Bookmarks and playlists export to separate JSON files. Select the entries you want. On the other device, click **Import** and choose the file. Importing merges playlists with matching names. JSON stores links and paths without the game files. Grant notification permission separately on each device.

<a name="en-share"></a>

## Sharing

Use the link icon in a collection, game or playlist. Open the link in a browser or paste it into the installed app’s public link field. If a game file has been renamed or removed, the collection still opens.

- **Collections and games.** Recipients can see the existing public source address. Sharing a link does not change permissions or publish files.
- **Small playlists.** Copy a link if the compressed playlist fits within 2,000 characters. Recipients can save a separate copy. Existing playlists with the same name are preserved.
- **Large playlists.** If the game list is too long for a link, click **Download JSON** in the **Share** dialog and send the file directly to the recipient, for example in a chat. They can open the catalog, click the books icon beside **My collections** and choose **Import**. The file contains collection links and game paths. Games are downloaded separately. If the file exceeds 8 MB, split the playlist into smaller ones.
- **Local folders and ZIPs.** Playlists with local games can be transferred as JSON. The recipient needs the same folder or ZIP. The catalog does not upload local files.

<details>
<summary>How to share a large playlist by link instead of sending a file</summary>

If all games in the playlist come from online collections, you can put just the downloaded JSON file on Yandex Disk. You do not need to upload the games.

1. Upload the JSON to Yandex Disk and copy the public link to that file.
2. In **Share**, expand **Link to published JSON**, paste the link and click **Create link**.
3. Send the link generated by the catalog to the recipient.

The catalog reads the game list from the JSON when the recipient opens the link. If you update the file, the recipient must reopen the link. Saved copies do not update automatically.

</details>

<a name="en-download"></a>

## Downloading games and media

**For a single system**, select games in a collection, click **Download**, then choose the target profile and media. **Download ZIP** preserves the folder layout. With **Individual files**, place each file in the folder shown. The ROM format stays the same.

The bottom bar shows the known size of selected ROMs. The download dialog includes related discs and selected media. A ≥ sign indicates a lower bound. The final ZIP size may differ.

### A complete playlist for NextUI

1. Open a playlist and click **Download for NextUI**. The ZIP includes the entire playlist, including games from other systems and games hidden by filters.
2. Check the names of the system folders under `Roms` on your card, including emulator tags. You can turn off covers. Select the original local folders or ZIPs if prompted.
3. Click **Download ZIP**. Check for conflicting filenames before extracting to the root of your card.

Example archive for a playlist named “To play” with one game and its cover

```
Roms/Super Nintendo (SFC)/Game.sfc
Roms/Super Nintendo (SFC)/.media/Game.png
Collections/To play.txt
```

The catalog generates the TXT file automatically. Its entry `/Roms/Super Nintendo (SFC)/Game.sfc` points to the game in the archive. For a multi-disc game with an M3U playlist, the entry points to the `.m3u` file. A regular NextUI download from a collection goes into a single console’s folder.

### Standalone muOS media

Open a ZIP containing `MUOS/info/catalogue/` even if it has no ROMs. Select a system to download available covers, previews or descriptions. Media-only entries cannot be packaged as playable games in a NextUI ZIP.

<a name="en-app"></a>

## Install the app

Save Sync Catalog runs in your browser without an account. To launch it in a separate window from your desktop or home screen, choose **Install app** in your browser menu. On mobile, look under **Add to Home screen**. The wording and availability of these options depend on your browser.

The catalog checks bookmarks when the selected interval has elapsed, including when you launch the catalog, return to its tab or keep it open. After you install the progressive web app (PWA), some browsers also allow checks while the catalog is closed. **The browser decides when background checks run**, so notifications may arrive later than the selected interval.

Bookmarks, playlists and settings stay in your current browser. Clearing site data removes them.

<a name="en-gamelist"></a>

## Preparing your own collection

For descriptions and extra filters, add a `gamelist.xml` file in EmulationStation format. Save it as UTF-8 in the system folder, including when that folder is inside a ZIP. Add one `<game>` entry per game inside `<gameList>`. The game path (`<path>`) is required. The name (`<name>`), artwork (`<image>`), and description (`<desc>`) are optional.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<gameList>
  <game>
    <path>./Example.nes</path>
    <name>Example Game</name>
    <image>./media/Example.png</image>
  </game>
</gameList>
```

In this example, `Example.nes` sits next to `gamelist.xml`, and `Example.png` is in the `media` subfolder. Use paths relative to the XML file’s folder. Do not use external URLs, absolute paths, or `../` segments. For a multi-disc game, point `<path>` to its playlist (for example, `./Example.m3u`) and include every file it references.

Without XML, the catalog uses file extensions and matches media by name, such as `Sonic.md` and `images/Sonic.png`. ZIP files inside a collection may be individual games. Use XML for custom titles, unusual formats or ambiguous matches. Without XML, checks use the main file path, size and available checksum.

<details>
<summary>Other collection layouts</summary>

- **Recalbox.** Put `gamelist.xml` at the root of `gamelist.zip`. The list archive is limited to 32 MiB compressed and 64 MiB uncompressed. Within one folder, the priority is `gamelist.xml`, then `miyoogamelist.xml`, then `gamelist.zip`.
- **Separate lists.** Open a common parent folder or ZIP containing `roms/nes/` alongside `gamelists/nes/gamelist.xml` or `.emulationstation/gamelists/nes/gamelist.xml`. System folder names must match. XML still determines which games appear.
- **NextUI.** Without XML, the catalog reads `map.txt` from game folders. Separate the filename including extension and the display name with one tab. A leading dot in the display name hides the entry. Put artwork for `Game.sfc` in `.media/Game.png`.
- **Importing NextUI Collections.** Open the common parent of `Roms/` and `Collections/`. If a suitable TXT is found, expand **NextUI Collections** below the games. Choose a TXT from the collection or your device. Each line should contain a path such as `/Roms/SNES (SFC)/Game.sfc`. Check the match count before importing.
- **muOS.** Open the parent folder of `ROMS/<system>/` and `MUOS/info/catalogue/<system>/`. Without XML, the catalog matches covers in `box`, screenshots in `preview`, descriptions in `text` and manuals in `manual` by ROM basename. Exact system folders take priority. Some abbreviations work too, such as `SNES` for `Nintendo SNES - SFC`. Shared muOS media are skipped for duplicate basenames.
- **Extra media.** For local folders, ZIPs and Internet Archive sources, the catalog also fills missing XML media fields from matching filenames such as `Game-thumb.png` and `Game-snap.png`. Existing fields are preserved.

</details>

<a name="en-faq"></a>

## Troubleshooting

| Problem | What to try |
| --- | --- |
| A ZIP link won’t open | If the host blocks partial reads, download the ZIP yourself and open it locally. For MEGA, check that the link includes the key after `#`. |
| Too many Yandex Disk folders | Open a single system folder. The catalog scans up to 350 folders per pass. |
| Only some games appear | Check the listed archives and click **Refresh**. The current tab can reuse file lists for unchanged ZIPs. A manual refresh requests them again. |
| Missing filters or descriptions | Check the game list. Filenames alone do not provide genre or player count. |
| Missing disc or media file | Check the paths. For regular downloads, deselect the affected game or media. For a NextUI playlist, you can turn off covers. |
| ZIP too large for the browser | Choose **Individual files** for a regular download. For NextUI, create a smaller playlist. |
| Bookmarks disappeared after clearing site data | Import a saved JSON file. Export bookmarks and playlists before clearing site data. |

[↑ Back to English](#english)
