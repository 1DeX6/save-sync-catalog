<a name="top"></a>
<p align="center"><img src="screenshots/catalog-logo.png" width="420" alt="Save Sync Catalog logo"></p>
<h1 align="center">Save Sync Catalog</h1>
<p align="center">Browse Retro Game Collections &amp; Download Selected Games</p>

<p align="center">
  <img src="https://img.shields.io/badge/%D0%98%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8-%D0%AF%D0%BD%D0%B4%D0%B5%D0%BA%D1%81%20%D0%94%D0%B8%D1%81%D0%BA%20%7C%20Internet%20Archive-blue?style=flat-square" alt="Источники: Яндекс Диск и Internet Archive">
  <img src="https://img.shields.io/badge/ZIP-%D0%9E%D0%BD%D0%BB%D0%B0%D0%B9%D0%BD%20%7C%20%D0%A1%20%D1%83%D1%81%D1%82%D1%80%D0%BE%D0%B9%D1%81%D1%82%D0%B2%D0%B0-orange?style=flat-square" alt="ZIP: по ссылке или с устройства">
</p>

<p align="center">
  <a href="https://1dex6.github.io/save-sync-catalog/"><img src="https://img.shields.io/badge/%D0%9E%D1%82%D0%BA%D1%80%D1%8B%D1%82%D1%8C-Save%20Sync%20Catalog-8957E5?style=for-the-badge&amp;logo=github" alt="Открыть Save Sync Catalog"></a>
</p>

<p align="center"><strong>RU</strong> · <a href="#english">English ↓</a></p>

<p align="center">
  <a href="#ru-features">Возможности</a> · <a href="#ru-screenshots">Скриншоты</a> · <a href="#ru-systems">Поддерживаемые системы</a> · <a href="#ru-usage">Как пользоваться</a> · <a href="#ru-gamelist">gamelist.xml</a> · <a href="#ru-faq">FAQ</a>
</p>

<a name="ru-features"></a>

## Возможности

**Save Sync Catalog** позволяет просмотреть сборник ретроигр на компьютере, планшете или телефоне и скачать только нужные игры. Вставьте публичную ссылку на Яндекс Диск или Internet Archive, укажите прямую HTTPS-ссылку на ZIP или откройте уже скачанный ZIP-архив с устройства.

**В исходном сборнике нужен файл `gamelist.xml` в формате EmulationStation.**

- Ищите игры по названию, выбирайте жанр и переключайтесь между списком и плитками.
- Просматривайте обложки, скриншоты и видео. Руководства можно открыть или скачать отдельно.
- Выберите систему и медиафайлы. Каталог подготовит игровой список или структуру папок для вашего устройства. Для многодисковых игр он проверит и добавит связанные файлы.
- Сохраняйте сборники в закладках и проверяйте, какие записи добавились, изменились или исчезли.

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
4. Сохраните сборник в **Мои сборники**, чтобы возвращаться к нему. При открытии сохранённого сборника или ручном обновлении каталог сравнивает записи списка и показывает, что добавилось, изменилось или исчезло. Если содержимое ROM поменялось, а запись в списке осталась прежней, каталог этого не увидит. Закладки и настройки хранятся в текущем браузере.

<a name="ru-gamelist"></a>

## Как подготовить gamelist.xml

Для открытия сборника нужен файл `gamelist.xml` в формате EmulationStation. Сохраните его в UTF-8 в папке системы, в том числе внутри ZIP. Для каждой игры добавьте запись `<game>` внутри `<gameList>`. Обязателен путь к игре (`<path>`). Название (`<name>`), обложка (`<image>`) и описание (`<desc>`) необязательны.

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

Без `gamelist.xml` каталог не составит список игр сам. `miyoogamelist.xml` и раскладка без XML для NextUI или muOS — форматы скачивания, а не открытия сборника.

<a name="ru-faq"></a>

## Если что-то не получается

- Каталог читает сборники с `gamelist.xml`. Если в большой папке нужный список не нашёлся, откройте ссылку прямо на папку консоли или на отдельный архив.
- Для локального архива нажмите **Открыть ZIP с устройства** или перетащите файл на блок открытия сборника. Файл не отправляется в интернет. После закрытия страницы его нужно выбрать заново.
- Для ZIP на Яндекс Диске укажите публичную ссылку на сам архив. Для прямой ссылки хостинг должен разрешать браузеру читать архив по частям. Каталог не скачивает весь ZIP ради просмотра.
- Если в источнике нет обязательного файла, например одного из дисков, или отмеченного медиа, каталог сообщит об этом вместо выдачи неполного ZIP. Снимите отметку с проблемной игры или медиа и повторите.
- Если браузер не может собрать большой архив, выберите **По файлам**. Если ссылка Яндекс Диска успела истечь, откройте окно скачивания заново.

Каталог не отправляет игры на консоль и не синхронизирует сохранения. Для синхронизации сохранений есть отдельный [проект Save Sync](https://github.com/1DeX6/save-sync).

---

---

<a name="english"></a>
<p align="center"><img src="screenshots/catalog-logo.png" width="420" alt="Save Sync Catalog logo"></p>
<h1 align="center">Save Sync Catalog</h1>
<p align="center">Browse Retro Game Collections &amp; Download Selected Games</p>

<p align="center">
  <img src="https://img.shields.io/badge/Sources-Yandex%20Disk%20%7C%20Internet%20Archive-blue?style=flat-square" alt="Sources: Yandex Disk and Internet Archive">
  <img src="https://img.shields.io/badge/ZIP-Online%20%7C%20On%20device-orange?style=flat-square" alt="ZIP: from a link or your device">
</p>

<p align="center">
  <a href="https://1dex6.github.io/save-sync-catalog/"><img src="https://img.shields.io/badge/Open-Save%20Sync%20Catalog-8957E5?style=for-the-badge&amp;logo=github" alt="Open Save Sync Catalog"></a>
</p>

<p align="center"><a href="#top">Русский ↑</a> · <strong>EN</strong></p>

<p align="center">
  <a href="#en-features">Features</a> · <a href="#en-screenshots">Screenshots</a> · <a href="#en-systems">Supported systems</a> · <a href="#en-usage">How to use it</a> · <a href="#en-gamelist">gamelist.xml</a> · <a href="#en-faq">FAQ</a>
</p>

<a name="en-features"></a>

## Features

**Save Sync Catalog** lets you browse a retro game collection on your computer, tablet, or phone and download just the games you want. Paste a public Yandex Disk or Internet Archive link, enter a direct HTTPS link to a ZIP, or open a ZIP you’ve already downloaded to your device.

**The source collection must include an EmulationStation `gamelist.xml` file.**

- Search by title, filter by genre, and switch between list and grid views.
- Browse artwork, screenshots, and videos. Open or download game manuals separately.
- Select your target system and media. The catalog prepares the game list or folder layout your device expects and includes linked files for multi-disc games.
- Bookmark collections and check which entries have been added, changed, or removed.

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
4. Save the collection under **My collections** to come back to it. When you open a saved collection or refresh it manually, the catalog compares game list entries and shows what was added, changed, or removed. If a ROM file changes but its entry stays the same, the catalog won't detect the change. Bookmarks and settings stay in your current browser.

<a name="en-gamelist"></a>

## Preparing gamelist.xml

To open a collection, it needs a `gamelist.xml` file in EmulationStation format. Save it as UTF-8 in the system folder, including when that folder is inside a ZIP. Add one `<game>` entry per game inside `<gameList>`. The game path (`<path>`) is required. The name (`<name>`), artwork (`<image>`), and description (`<desc>`) are optional.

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

The catalog does not build a game list from a folder without `gamelist.xml`. `miyoogamelist.xml` and the XML-free layouts for NextUI and muOS are download formats, not collection input formats.

<a name="en-faq"></a>

## Troubleshooting

- The catalog reads collections with a `gamelist.xml` file. If it can't find the right list in a large folder, open a direct link to the console's folder or to an individual archive.
- To open a local archive, choose **Open ZIP from device**, or drop the file on the collection opener. The file is never uploaded. Select it again after closing the page.
- For a Yandex Disk ZIP, use the public link to the archive itself. For direct links, the host must let the browser read the archive in parts. The catalog does not download the entire ZIP just to browse it.
- If a required file, such as a disc or selected media, is missing from the source, the catalog reports the problem instead of creating an incomplete ZIP. Deselect the affected game or media and try again.
- If the browser can't build a large archive, choose **Individual files**. If a Yandex Disk download link expires, reopen the download dialog for a fresh link.

The catalog doesn't send games to your console or sync your saves. For save syncing, use the separate [Save Sync project](https://github.com/1DeX6/save-sync).
