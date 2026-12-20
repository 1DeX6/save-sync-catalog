<a name="top"></a>
<h1 align="center">Save Sync Catalog</h1>

## Русский

<p align="center"><img src="screenshots/catalog-logo.png" width="416" height="300" alt="Логотип Save Sync Catalog"></p>
<p align="center">Сборники ретроигр: просмотр и скачивание</p>

<p align="center">
  <img src="https://img.shields.io/badge/%D0%98%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8-%D0%AF%D0%BD%D0%B4%D0%B5%D0%BA%D1%81%20%D0%94%D0%B8%D1%81%D0%BA%20%7C%20Internet%20Archive-blue?style=flat-square" alt="Источники: Яндекс Диск и Internet Archive">
  <img src="https://img.shields.io/badge/ZIP-%D0%9E%D0%BD%D0%BB%D0%B0%D0%B9%D0%BD%20%7C%20%D0%A1%20%D1%83%D1%81%D1%82%D1%80%D0%BE%D0%B9%D1%81%D1%82%D0%B2%D0%B0-orange?style=flat-square" alt="ZIP: по ссылке или с устройства">
</p>

<p align="center">
  <a href="https://1dex6.github.io/save-sync-catalog/"><img src="https://img.shields.io/badge/%D0%9E%D1%82%D0%BA%D1%80%D1%8B%D1%82%D1%8C-Save%20Sync%20Catalog-8957E5?style=for-the-badge" alt="Открыть Save Sync Catalog"></a>
</p>

<p align="center"><strong>RU</strong> · <a href="#english">English ↓</a></p>

<p align="center">
  <a href="#скриншоты">Скриншоты</a> · <a href="#поддерживаемые-системы">Поддерживаемые системы</a> · <a href="#как-пользоваться">Как пользоваться</a> · <a href="#как-подготовить-gamelistxml">Как подготовить gamelist.xml</a>
</p>

[Основной проект Save Sync](https://github.com/1DeX6/save-sync)

Save Sync Catalog открывает сборники ретроигр по публичным ссылкам Яндекс Диска и Internet Archive, по прямым HTTPS-ссылкам на ZIP или из ZIP-файла на устройстве. Можно посмотреть обложки, описания и руководства, выбрать нужные игры и скачать их вместе с медиа.

Выберите прошивку в поле **«Система для скачивания»**, и каталог подготовит архив: добавит нужный игровой список или разложит файлы по папкам, которые читает система. Если у игры несколько дисков, каталог проверит и включит связанные файлы.

### Скриншоты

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

### Поддерживаемые системы

| Система для скачивания | Что будет в архиве |
| --- | --- |
| Batocera, KNULLI, RetroBat, RetroPie, ROCKNIX, ArkOS / dArkOS, AmberELEC, EmuELEC | `gamelist.xml` и выбранные медиа в формате для этой системы. Распакуйте архив в папку нужной консоли. |
| Recalbox до 10.1 | `gamelist.xml`, основное изображение, миниатюра и видео, если они выбраны. |
| Recalbox 10.1 | `gamelist.xml` с полями для основного изображения, обложки, логотипа, видео, PDF-руководств, карт и подсказок. |
| OnionOS | `miyoogamelist.xml`, PNG-обложки в `Imgs/` и PDF-руководства в `Manuals/`. |
| spruceOS 4.x | `miyoogamelist.xml` и PNG-обложки в `Imgs/`. Раскладка сверена с кодом spruceOS 4.7.0. |
| NextUI | Игры и PNG-обложки в `.media/`, без XML. Распакуйте в папку консоли с тегом эмулятора, например `Roms/Super Nintendo (SFC)`. |
| muOS | Игры в `ROMS/`; обложки, скриншоты, описания и TXT-руководства в `MUOS/info/catalogue/`. Выберите папку каталога для своей системы и распакуйте ZIP в корень карты. XML не нужен. |
| Без привязки к системе | `gamelist.xml` с исходными полями и любые распознанные медиа на выбор. |

Для OnionOS, spruceOS и Recalbox распакуйте архив в папку нужной консоли, сохранив структуру папок. Если там уже есть игровой список, сделайте его резервную копию перед заменой: новый список содержит только выбранные игры.

### Как пользоваться

1. Вставьте публичную ссылку на сборник. Если в нём несколько игровых систем, выберите нужную.
2. Откройте карточку игры для описания и медиа. Изображения можно развернуть и листать свайпом или стрелками. Значок книги ведёт к руководству: PDF и TXT можно открыть или скачать отдельно.
3. Отметьте нужные игры, нажмите **Скачать**, укажите систему в поле **«Система для скачивания»** и отметьте нужные типы медиа. Можно скачать **ZIP** со всей структурой или выбрать **По файлам** и разложить их по указанным папкам. Формат самих ROM не меняется.
4. Сохраните сборник в **Мои сборники**, чтобы возвращаться к нему. При открытии сохранённого сборника или ручном обновлении каталог сравнивает записи списка и показывает, что добавилось, изменилось или исчезло. Если содержимое ROM поменялось, а запись в списке осталась прежней, каталог этого не увидит. Закладки и настройки хранятся в текущем браузере.

### Как подготовить gamelist.xml

Для открытия сборника нужен файл `gamelist.xml` в формате EmulationStation. Сохраните его в UTF-8 в папке системы, в том числе внутри ZIP. Для каждой игры добавьте запись `<game>` внутри `<gameList>`. Обязателен путь к игре (`<path>`); название (`<name>`), обложка (`<image>`) и описание (`<desc>`) необязательны.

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

В этом примере `Example.nes` лежит рядом с `gamelist.xml`, а `Example.png` — в подпапке `media`. Указывайте пути относительно папки, где лежит XML: без внешних ссылок, абсолютных путей и переходов через `../`. Для игры с несколькими дисками укажите в `<path>` её плейлист (например, `./Example.m3u`) и положите в сборник все файлы, на которые он ссылается.

Без `gamelist.xml` каталог не составит список игр сам. `miyoogamelist.xml` и раскладка без XML для NextUI или muOS — форматы скачивания, а не открытия сборника.

### Если что-то не получается

- Каталог читает сборники с `gamelist.xml`. Если в большой папке нужный список не нашёлся, откройте ссылку прямо на папку консоли или на отдельный архив.
- Для локального архива нажмите **Открыть ZIP с устройства** или перетащите файл на блок открытия сборника. Файл не отправляется в интернет. После закрытия страницы его нужно выбрать заново.
- Для ZIP на Яндекс Диске укажите публичную ссылку на сам архив. Для прямой ссылки хостинг должен разрешать браузеру читать архив по частям. Каталог не скачивает весь ZIP ради просмотра.
- Если в источнике нет обязательного файла, например одного из дисков, или отмеченного медиа, каталог сообщит об этом вместо выдачи неполного ZIP. Снимите отметку с проблемной игры или медиа и повторите.
- Если браузер не может собрать большой архив, выберите **По файлам**. Если ссылка Яндекс Диска успела истечь, откройте окно скачивания заново.

Каталог не отправляет игры на консоль и не синхронизирует сохранения. Для синхронизации сохранений есть отдельный [проект Save Sync](https://github.com/1DeX6/save-sync).

---

## English

<p align="center"><img src="screenshots/catalog-logo.png" width="416" height="300" alt="Save Sync Catalog logo"></p>
<p align="center">Browse and download retro game collections</p>

<p align="center">
  <img src="https://img.shields.io/badge/Sources-Yandex%20Disk%20%7C%20Internet%20Archive-blue?style=flat-square" alt="Sources: Yandex Disk and Internet Archive">
  <img src="https://img.shields.io/badge/ZIP-Online%20%7C%20On%20device-orange?style=flat-square" alt="ZIP: from a link or your device">
</p>

<p align="center">
  <a href="https://1dex6.github.io/save-sync-catalog/"><img src="https://img.shields.io/badge/Open-Save%20Sync%20Catalog-8957E5?style=for-the-badge" alt="Open Save Sync Catalog"></a>
</p>

<p align="center"><a href="#русский">Русский ↑</a> · <strong>EN</strong></p>

<p align="center">
  <a href="#screenshots">Screenshots</a> · <a href="#supported-systems">Supported systems</a> · <a href="#how-to-use-it">How to use it</a> · <a href="#preparing-gamelistxml">Preparing gamelist.xml</a>
</p>

[Main Save Sync project](https://github.com/1DeX6/save-sync)

Save Sync Catalog opens retro game collections from public Yandex Disk and Internet Archive links, from direct HTTPS links to ZIP files, or from a ZIP file on your device. Browse artwork, game descriptions, and manuals, then choose the games you want and download them with their media.

Choose your firmware under **Download for** and the catalog will build an archive with the game list or folder layout your system expects. For multi-disc games, it checks and includes the referenced files.

### Screenshots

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

### Supported systems

| Download for | What's in the archive |
| --- | --- |
| Batocera, KNULLI, RetroBat, RetroPie, ROCKNIX, ArkOS / dArkOS, AmberELEC, EmuELEC | `gamelist.xml` and selected media in the format for that system. Extract the archive into the ROM folder for the relevant console. |
| Recalbox before 10.1 | `gamelist.xml` with the main image, thumbnail, and video if selected. |
| Recalbox 10.1 | `gamelist.xml` with fields for the main image, cover, logo, video, PDF manuals, maps, and tips. |
| OnionOS | `miyoogamelist.xml`, PNG covers in `Imgs/`, and PDF manuals in `Manuals/`. |
| spruceOS 4.x | `miyoogamelist.xml` and PNG covers in `Imgs/`. The layout was checked against the spruceOS 4.7.0 source. |
| NextUI | Games and PNG covers in `.media/`, with no XML. Extract into a ROM folder tagged for the emulator, such as `Roms/Super Nintendo (SFC)`. |
| muOS | Games in `ROMS/`; covers, screenshots, descriptions, and TXT manuals in `MUOS/info/catalogue/`. Choose the catalogue folder for your system and extract the ZIP to the root of the card. No XML is needed. |
| No specific system | `gamelist.xml` with the original fields and any recognized media you select. |

For OnionOS, spruceOS, and Recalbox, extract the archive into the ROM folder for the relevant console and keep the folder structure intact. Back up any existing game list before replacing it: the new list only contains the games you selected.

### How to use it

1. Paste a public collection link. If the collection contains several consoles, choose the one you want.
2. Open a game to see its description and media. Expand the images and browse them by swiping or using the arrow keys. The book icon opens the manual section, where you can view or download PDF and TXT manuals separately.
3. Select the games and click **Download**. Choose a system under **Download for**, then select the media types you want. Download a **ZIP** to keep the folder structure, or choose **Individual files** and put them in the folders shown. ROMs aren't converted.
4. Save the collection under **My collections** to come back to it. When you open a saved collection or refresh it manually, the catalog compares game list entries and shows what was added, changed, or removed. If a ROM file changes but its entry stays the same, the catalog won't detect the change. Bookmarks and settings stay in your current browser.

### Preparing gamelist.xml

To open a collection, it needs a `gamelist.xml` file in EmulationStation format. Save it as UTF-8 in the system folder, including when that folder is inside a ZIP. Add one `<game>` entry per game inside `<gameList>`. The game path (`<path>`) is required; the name (`<name>`), artwork (`<image>`), and description (`<desc>`) are optional.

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

### Troubleshooting

- The catalog reads collections with a `gamelist.xml` file. If it can't find the right list in a large folder, open a direct link to the console's folder or to an individual archive.
- To open a local archive, choose **Open ZIP from device**, or drop the file on the collection opener. The file is never uploaded. Select it again after closing the page.
- For a Yandex Disk ZIP, use the public link to the archive itself. For direct links, the host must let the browser read the archive in parts. The catalog does not download the entire ZIP just to browse it.
- If a required file, such as a disc or selected media, is missing from the source, the catalog reports the problem instead of creating an incomplete ZIP. Deselect the affected game or media and try again.
- If the browser can't build a large archive, choose **Individual files**. If a Yandex Disk download link expires, reopen the download dialog for a fresh link.

The catalog doesn't send games to your console or sync your saves. For save syncing, use the separate [Save Sync project](https://github.com/1DeX6/save-sync).
