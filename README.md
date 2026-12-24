<a name="top"></a>
<p align="center"><img src="screenshots/catalog-logo.png" width="420" alt="Save Sync Catalog logo"></p>
<h1 align="center">Save Sync Catalog</h1>
<p align="center">Просматривайте сборники ретроигр, отслеживайте обновления и скачивайте выбранные игры</p>

<p align="center">
  <img src="https://img.shields.io/badge/%D0%98%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8-%D0%AF%D0%BD%D0%B4%D0%B5%D0%BA%D1%81%20%D0%94%D0%B8%D1%81%D0%BA%20%7C%20Internet%20Archive-blue?style=flat-square" alt="Источники: Яндекс Диск и Internet Archive">
  <img src="https://img.shields.io/badge/ZIP-%D0%9E%D0%BD%D0%BB%D0%B0%D0%B9%D0%BD%20%7C%20%D0%A1%20%D1%83%D1%81%D1%82%D1%80%D0%BE%D0%B9%D1%81%D1%82%D0%B2%D0%B0-orange?style=flat-square" alt="ZIP: по ссылке или с устройства">
</p>

<p align="center">
  <a href="https://1dex6.github.io/save-sync-catalog/"><img src="https://img.shields.io/badge/%D0%9E%D1%82%D0%BA%D1%80%D1%8B%D1%82%D1%8C-Save%20Sync%20Catalog-8957E5?style=for-the-badge&amp;logo=github" alt="Открыть Save Sync Catalog"></a>
</p>

<p align="center"><strong>RU</strong> · <a href="#english">English ↓</a></p>

<p align="center">
  <a href="#ru-features">Возможности</a> · <a href="#ru-screenshots">Скриншоты</a> · <a href="#ru-systems">Поддерживаемые системы</a> · <a href="#ru-usage">Как пользоваться</a> · <a href="#ru-watch">Проверки и уведомления</a> · <a href="#ru-app">Установка приложения</a> · <a href="#ru-gamelist">gamelist.xml</a> · <a href="#ru-faq">FAQ</a>
</p>

<a name="ru-features"></a>

## Возможности

**Save Sync Catalog** позволяет просмотреть сборник ретроигр на компьютере, планшете или телефоне и скачать только нужные игры. Вставьте публичную ссылку на Яндекс Диск или Internet Archive, укажите прямую HTTPS-ссылку на ZIP или откройте уже скачанный ZIP-архив с устройства.

**Каталог открывает сборники с `gamelist.xml`, `miyoogamelist.xml` и без XML.** Если списка нет, названия берутся из имён ROM.

- Лупа рядом с «Мои сборники» ищет игры по названию и пути в сохранённых сборниках. После обновления нажмите «Проверить все сборники» один раз, чтобы заполнить индекс в этом браузере.
- Кнопка с книгами переносит закладки через JSON. Файл содержит публичные ссылки, названия, пути и интервалы проверок. При экспорте и импорте отметьте нужные сборники или нажмите «Выбрать всё». Дубли и уже добавленные закладки недоступны для выбора. Уведомления включаются отдельно на каждом устройстве.
- В поиске по играм доступны фильтры по игрокам, языку и региону, если эти поля заполнены в списке.
- Внизу виден известный размер выбранных ROM. В окне скачивания учитываются связанные диски и выбранные медиа. Знак ≥ означает нижнюю границу. Размер готового архива может отличаться.

- Ищите игры по названию, выбирайте жанр и переключайтесь между списком и плитками.
- Просматривайте обложки, скриншоты и видео. Руководства можно открыть или скачать отдельно.
- Выберите систему и медиафайлы. Каталог подготовит игровой список или структуру папок для вашего устройства. Для многодисковых игр он проверит и добавит связанные файлы.
- Сохраняйте ссылки в закладках, настраивайте автоматические проверки и получайте уведомления об изменениях.

### Мои подборки

Нажмите звезду в карточке игры или на нижней панели после выбора нескольких игр. Создайте подборку, например «Хочу пройти», или отметьте несколько существующих. В одной подборке могут быть игры из разных сборников. На главной странице можно переименовать подборку, убрать игру или удалить всю подборку.

Подборка открывается как каталог с обложками. Переключайтесь между списком и плитками, ищите игры по названию или файлу и выбирайте исходный сборник в фильтре. Кнопка настроек рядом с названием позволяет переименовать или удалить подборку.

Нажмите на игру, чтобы посмотреть её описание и медиа или скачать её прямо из подборки. Крестик убирает игру только из этой подборки. Для локального ZIP после перезапуска выберите тот же архив. Подборки хранятся в браузере. Через кнопку с книгами можно экспортировать выбранные подборки в отдельный JSON и импортировать его на другом устройстве. В файле есть ссылки и пути к играм, сами ROM в него не входят. При импорте одноимённые подборки объединяются.

Поиск в сборнике и по закладкам учитывает варианты написания «ё» и «е», дефисы, перестановку слов и номера частей вроде II и 2. Точные совпадения идут первыми. При возврате в сборник в той же вкладке восстанавливаются поиск, фильтры и позиция в списке. Сортировка сохраняется для каждого сборника отдельно.

<a name="ru-screenshots"></a>

## Скриншоты

![Каталог NES с панелью выбранных игр в тёмной теме](screenshots/catalog.jpg)

<details>
<summary>Главная, карточка игры и окно скачивания</summary>

**Открытие сборника по ссылке или из ZIP**

![Главная страница в светлой теме с полем ссылки и кнопкой открытия ZIP](screenshots/web.jpg)

**Карточка игры и руководство**

![Карточка Blackthorne с изображением, описанием и кнопками открытия и скачивания руководства](screenshots/rom.jpg)

**Выбор системы и медиа для скачивания**

![Окно скачивания в тёмной теме с выбором Batocera и типов медиа](screenshots/download.jpg)

</details>

<a name="ru-systems"></a>

## Поддерживаемые системы

| Система для скачивания | Что будет в архиве |
| --- | --- |
| Batocera, KNULLI, RetroBat, RetroPie, ROCKNIX, ArkOS / dArkOS, AmberELEC, EmuELEC | `gamelist.xml` и выбранные медиа в формате для этой системы. Распакуйте архив в папку нужной консоли. |
| Recalbox до 10.1 | `gamelist.xml`, основное изображение, миниатюра и видео, если они выбраны. |
| Recalbox 10.1 | `gamelist.xml` с полями для основного изображения, обложки, логотипа, видео, PDF-руководств, карт и подсказок. |
| OnionOS | `miyoogamelist.xml`, PNG-обложки в `Imgs/` и PDF-руководства в `Manuals/`. |
| spruceOS 4.x | `miyoogamelist.xml` и PNG-обложки в `Imgs/`. Раскладка сверена с кодом spruceOS 4.7.0. |
| NextUI | Игры и PNG-обложки в `.media/`, без XML. Распакуйте в папку консоли с тегом эмулятора, например `Roms/Super Nintendo (SFC)`. |
| muOS | Игры в `ROMS/`, обложки, скриншоты, описания и TXT-руководства в `MUOS/info/catalogue/`. Выберите папку каталога для своей системы и распакуйте ZIP в корень карты. XML не нужен. |
| Без привязки к системе | `gamelist.xml` с исходными полями и любые распознанные медиа на выбор. |

Для OnionOS, spruceOS и Recalbox распакуйте архив в папку нужной консоли, сохранив структуру папок. Если там уже есть игровой список, сделайте его резервную копию перед заменой. Новый список содержит только выбранные игры.

<a name="ru-usage"></a>

## Как пользоваться

1. Вставьте ссылку на сборник или откройте ZIP-архив с устройства. Если в нём несколько игровых систем, выберите нужную.
2. Откройте карточку игры для описания и медиа. Изображения можно развернуть и листать свайпом или стрелками. Значок книги ведёт к руководству. PDF и TXT можно открыть или скачать отдельно.
3. Отметьте нужные игры, нажмите **Скачать**, укажите систему в поле **«Система для скачивания»** и отметьте нужные типы медиа. Можно скачать **ZIP** со всей структурой или выбрать **По файлам** и разложить их по указанным папкам. Формат самих ROM не меняется.
4. Чтобы следить за обновлениями сборника по ссылке, нажмите **«Сохранить сборник»**. Он появится на главной странице в разделе **«Мои сборники»**.

<a name="ru-watch"></a>

## Проверки и уведомления

При открытии сохранённого сборника каталог сравнивает текущий список игр с последним подтверждённым списком. **Колокольчик рядом с названием** показывает общее количество добавленных, изменённых и удалённых записей.

1. В разделе **«Мои сборники»** нажмите значок настроек справа от названия сборника.
2. В поле **«Автоматическая проверка»** выберите интервал — раз в сутки, раз в 7 или 30 дней. По умолчанию автопроверка отключена для каждой закладки.
3. Если хотите получать системные уведомления, включите **«Уведомления браузера»** и разрешите их показ. Нажмите **«Сохранить»**.

В окне закладки видна дата последней успешной проверки. Кнопка **«Проверить сейчас»** работает и при отключённой автопроверке. Чтобы проверить все закладки, нажмите значок обновления рядом с заголовком **«Мои сборники»**.

Откройте сборник и нажмите **«Новые и изменённые»**, чтобы отфильтровать игры. Количество удалённых записей указано отдельно. Кнопка **«Сбросить отметки»** убирает колокольчик и сохраняет текущий список для следующих сравнений. Колокольчик работает и без разрешения на уведомления.

Проверка отслеживает изменения игрового списка. Если заменить ROM, оставив запись в `gamelist.xml` прежней, каталог этого не обнаружит. ZIP с устройства нужно каждый раз выбирать вручную.

<a name="ru-app"></a>

## Установка приложения

Save Sync Catalog работает в браузере без регистрации. Чтобы запускать каталог в отдельном окне с рабочего стола или главного экрана, откройте меню браузера и выберите **«Установить приложение»**. На телефоне этот пункт может находиться в меню **«Добавить на главный экран»**. Название и доступность команды зависят от браузера.

Если выбранный интервал уже прошёл, каталог проверит закладки при запуске, возвращении на вкладку или во время работы. После установки веб-приложения (PWA) некоторые браузеры позволяют проверять сборники и при закрытом каталоге. **Время фоновой проверки определяет браузер**, поэтому уведомление может прийти позже выбранного срока.

Закладки и настройки хранятся в текущем браузере. При очистке данных сайта они удаляются.

<details>
<summary><strong>Android · Как убрать полосу внизу установленного приложения?</strong></summary>

Если в обычной вкладке Chrome фон доходит до края экрана, а в установленном каталоге снизу остаётся полоса, попробуйте включить Edge-to-Edge. Этот режим позволяет отображать фон под системной панелью навигации.

1. Вставьте `chrome://flags/#web-app-short-edges-cutout-mode` в адресную строку Chrome на Android и откройте страницу.
2. В разделе **Web App Short Edges Cutout Mode** выберите **Enabled (Standalone also enabled)**. Обычного **Enabled** для каталога недостаточно.
3. **Дважды перезапустите Chrome**, затем откройте Save Sync Catalog с главного экрана и проверьте обе темы.

Настройка экспериментальная и может повлиять на другие веб-приложения. Если нужного варианта нет, пропустите этот шаг. Чтобы отменить изменение, выберите **Default** и снова дважды перезапустите Chrome.

</details>

<a name="ru-gamelist"></a>

## Как подготовить gamelist.xml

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

<a name="ru-faq"></a>

## Если что-то не получается

- Если папка слишком большая, укажите ссылку на отдельную систему. Для Яндекс Диска установлен лимит в 350 папок за один обход.
- Для локального архива нажмите **Открыть ZIP с устройства** или перетащите файл на блок открытия сборника. Файл не отправляется в интернет. После закрытия страницы его нужно выбрать заново.
- Для ZIP на Яндекс Диске укажите публичную ссылку на сам архив. Для прямой ссылки хостинг должен разрешать браузеру читать архив по частям. Каталог не скачивает весь ZIP ради просмотра.
- Если в источнике нет обязательного файла, например одного из дисков, или отмеченного медиа, каталог сообщит об этом вместо выдачи неполного ZIP. Снимите отметку с проблемной игры или медиа и повторите.
- Если браузер не может собрать большой архив, выберите **По файлам**. Если ссылка Яндекс Диска успела истечь, откройте окно скачивания заново.

Каталог не отправляет игры на консоль и не синхронизирует сохранения. Для синхронизации сохранений есть отдельный [проект Save Sync](https://github.com/1DeX6/save-sync).

---

<a name="english"></a>
<p align="center"><img src="screenshots/catalog-logo.png" width="420" alt="Save Sync Catalog logo"></p>
<h1 align="center">Save Sync Catalog</h1>
<p align="center">Browse retro game collections, track updates and download selected games</p>

<p align="center">
  <img src="https://img.shields.io/badge/Sources-Yandex%20Disk%20%7C%20Internet%20Archive-blue?style=flat-square" alt="Sources: Yandex Disk and Internet Archive">
  <img src="https://img.shields.io/badge/ZIP-Online%20%7C%20On%20device-orange?style=flat-square" alt="ZIP: from a link or your device">
</p>

<p align="center">
  <a href="https://1dex6.github.io/save-sync-catalog/"><img src="https://img.shields.io/badge/Open-Save%20Sync%20Catalog-8957E5?style=for-the-badge&amp;logo=github" alt="Open Save Sync Catalog"></a>
</p>

<p align="center"><a href="#top">Русский ↑</a> · <strong>EN</strong></p>

<p align="center">
  <a href="#en-features">Features</a> · <a href="#en-screenshots">Screenshots</a> · <a href="#en-systems">Supported systems</a> · <a href="#en-usage">How to use it</a> · <a href="#en-watch">Checks and notifications</a> · <a href="#en-app">Install the app</a> · <a href="#en-gamelist">gamelist.xml</a> · <a href="#en-faq">FAQ</a>
</p>

<a name="en-features"></a>

## Features

**Save Sync Catalog** lets you browse a retro game collection on your computer, tablet, or phone and download just the games you want. Paste a public Yandex Disk or Internet Archive link, enter a direct HTTPS link to a ZIP, or open a ZIP you’ve already downloaded to your device.

**Collections can use `gamelist.xml`, `miyoogamelist.xml` or plain ROM files.** Without a list, filenames become game titles.

- Use the magnifier next to **My collections** to search saved collections by title or path. After updating, run **Check all collections** once to build the local index.
- Use the books button to transfer bookmarks as JSON. It includes public links, titles, paths and check intervals. Select individual collections or use **Select all** for export and import. Duplicates and existing bookmarks are disabled. Enable notifications separately on each device.
- Filter by players, language and region when the game list provides these fields.
- The selection bar shows known ROM sizes. The download dialog includes linked discs and selected media. ≥ indicates a lower bound. The final archive size can differ.

- Search by title, filter by genre, and switch between list and grid views.
- Browse artwork, screenshots, and videos. Open or download game manuals separately.
- Select your target system and media. The catalog prepares the game list or folder layout your device expects and includes linked files for multi-disc games.
- Bookmark collection links, schedule automatic checks and get notified when the game list changes.

### My playlists

Use the star in a game’s details or on the selection bar to add games to one or more playlists. Create a list such as “Play later” and add games from different collections. Open a playlist on the home page to rename it, remove games or delete the playlist.

Playlists open as catalogs with cover art. Switch between grid and list views, search by name or file, and filter by source collection. Use the settings button next to the title to rename or delete the playlist.

Open a game to view details and media or download it directly from the playlist. The × button removes the game from this playlist only. For local ZIP files, choose the original archive again after restarting. Playlists are stored in your browser. Use the books icon to export selected playlists to a separate JSON file and import them on another device. This file contains links and game paths but no ROMs. Playlists with matching names are merged.

Both searches handle reordered words, hyphens, Russian е and ё, and sequel numbers such as II and 2. Exact matches appear first. Reopening a collection in the same tab restores its filters, search and scroll position. Sort order is saved separately for each collection.

<a name="en-screenshots"></a>

## Screenshots

![NES catalog with the game selection bar in dark mode](screenshots/catalog-en.jpg)

<details>
<summary>Home, game details, and download options</summary>

**Open a collection from a link or a ZIP file**

![Light-mode home page with a link field and the local ZIP button](screenshots/web-en.jpg)

**Game details and manual**

![Blackthorne details with artwork, a description, and manual controls](screenshots/rom-en.jpg)

**Choose a system and media to download**

![Dark-mode download dialog with Batocera and media options](screenshots/download-en.jpg)

</details>

<a name="en-systems"></a>

## Supported systems

| Download for | What's in the archive |
| --- | --- |
| Batocera, KNULLI, RetroBat, RetroPie, ROCKNIX, ArkOS / dArkOS, AmberELEC, EmuELEC | `gamelist.xml` and selected media in the format for that system. Extract the archive into the ROM folder for the relevant console. |
| Recalbox before 10.1 | `gamelist.xml` with the main image, thumbnail, and video if selected. |
| Recalbox 10.1 | `gamelist.xml` with fields for the main image, cover, logo, video, PDF manuals, maps, and tips. |
| OnionOS | `miyoogamelist.xml`, PNG covers in `Imgs/`, and PDF manuals in `Manuals/`. |
| spruceOS 4.x | `miyoogamelist.xml` and PNG covers in `Imgs/`. The layout was checked against the spruceOS 4.7.0 source. |
| NextUI | Games and PNG covers in `.media/`, with no XML. Extract into a ROM folder tagged for the emulator, such as `Roms/Super Nintendo (SFC)`. |
| muOS | Games in `ROMS/`, covers, screenshots, descriptions, and TXT manuals in `MUOS/info/catalogue/`. Choose the catalogue folder for your system and extract the ZIP to the root of the card. No XML is needed. |
| No specific system | `gamelist.xml` with the original fields and any recognized media you select. |

For OnionOS, spruceOS, and Recalbox, extract the archive into the ROM folder for the relevant console and keep the folder structure intact. Back up any existing game list before replacing it: the new list only contains the games you selected.

<a name="en-usage"></a>

## How to use it

1. Paste a collection link or open a ZIP from your device. If the collection contains several consoles, choose the one you want.
2. Open a game to see its description and media. Expand the images and browse them by swiping or using the arrow keys. The book icon opens the manual section, where you can view or download PDF and TXT manuals separately.
3. Select the games and click **Download**. Choose a system under **Download for**, then select the media types you want. Download a **ZIP** to keep the folder structure, or choose **Individual files** and put them in the folders shown. ROMs aren't converted.
4. To track a collection opened from a link, click **Save collection**. It will appear under **My collections** on the home page.

<a name="en-watch"></a>

## Checks and notifications

When you open a saved collection, the catalog compares its current games with the last list you marked as seen. **The bell next to the collection name** shows the total number of added, changed and removed entries.

1. Under **My collections**, click the settings icon to the right of a collection.
2. Under **Automatic checks**, choose **Daily**, **Every 7 days** or **Every 30 days**. Automatic checks are off by default for each bookmark.
3. To receive system notifications, turn on **Browser notifications** and grant permission when prompted. Click **Save**.

The bookmark dialog shows the last successful check. **Check now** works even when automatic checks are off. To check all bookmarks, click the refresh icon next to **My collections**.

Open the collection and select **New and changed** to filter the games. The number of removed entries appears separately. **Mark seen** clears the bell and saves the current list for future comparisons. The bell works even if you decline browser notifications.

Checks track game list entries. Replacing a ROM without changing its `gamelist.xml` entry will go undetected. You need to select local ZIP files manually each time.

<a name="en-app"></a>

## Install the app

Save Sync Catalog runs in your browser without an account. To launch it in a separate window from your desktop or home screen, choose **Install app** in your browser menu. On mobile, look under **Add to Home screen**. The wording and availability of these options depend on your browser.

The catalog checks bookmarks when the selected interval has elapsed, including when you launch the catalog, return to its tab or keep it open. After you install the progressive web app (PWA), some browsers also allow checks while the catalog is closed. **The browser decides when background checks run**, so notifications may arrive later than the selected interval.

Bookmarks and settings stay in your current browser. Clearing site data removes them.

<details>
<summary><strong>Android · How do I remove the strip at the bottom of the installed app?</strong></summary>

If the background reaches the bottom of the screen in a Chrome tab but a strip remains in the installed catalog, try enabling edge-to-edge display. This lets the background extend behind the system navigation bar.

1. Paste `chrome://flags/#web-app-short-edges-cutout-mode` into the Chrome address bar on Android and open the page.
2. Under **Web App Short Edges Cutout Mode**, select **Enabled (Standalone also enabled)**. The plain **Enabled** option is insufficient for the catalog.
3. **Restart Chrome twice**, then open Save Sync Catalog from your home screen and check both themes.

This experimental setting may affect other web apps. If the option is missing, skip this workaround. To undo the change, select **Default** and restart Chrome twice again.

</details>

<a name="en-gamelist"></a>

## Preparing gamelist.xml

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

<a name="en-faq"></a>

## Troubleshooting

- For large collections, link directly to a single system. Yandex Disk scans are limited to 350 directories per pass.
- To open a local archive, choose **Open ZIP from device**, or drop the file on the collection opener. The file is never uploaded. Select it again after closing the page.
- For a Yandex Disk ZIP, use the public link to the archive itself. For direct links, the host must let the browser read the archive in parts. The catalog does not download the entire ZIP just to browse it.
- If a required file, such as a disc or selected media, is missing from the source, the catalog reports the problem instead of creating an incomplete ZIP. Deselect the affected game or media and try again.
- If the browser can't build a large archive, choose **Individual files**. If a Yandex Disk download link expires, reopen the download dialog for a fresh link.

The catalog doesn't send games to your console or sync your saves. For save syncing, use the separate [Save Sync project](https://github.com/1DeX6/save-sync).
