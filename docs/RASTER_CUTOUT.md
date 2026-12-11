# Raster Cutout pilot — 3.1d-b (draft)

Hybrid art pack: the existing 29-group SVG reference remains available while independently prepared PNG artwork is substituted per layer. No production render or new dependencies.

- Manifest v1: bear, angle 0°, revision positive integer, logical canvas 480×640.
- Each override specifies a known rig part id, local PNG path under assets/characters/bear/raster/, native pixel width/height, logical crop rectangle and exact existing world pivot. No stretching, off-canvas rectangles, duplicated ids or arbitrary external paths.
- Compiler preserves the existing actual paint order and parent relationships, calculates pivot in image pixels, snapshots immutable input, leaves remaining layers as SVG. This is a technical registration contract, not approval of the image or character canon.
- RGBA PNG header checks dimensions and format only; does not prove actual transparency, chunk integrity, hidden-area recovery or image quality. Those require decoding and visual tests.
- A full illustration cannot be split automatically into usable rig layers merely by cropping visible regions. Hidden areas must be reconstructed and the neutral pose and movement inspected. Existing 29 anchors remain a provisional technical rig; if the art differs significantly, document a new mapping rather than silently distort the art.
- First pilot replaces only head artwork, then checks neck, ears and facial overlays. Independent hands and clothing follow only after this succeeds.
- Model sheet and art reference remain draft; a reference image is not a cutout resource. No production publishing until visual, rights and resource gates are passed.

## Проверенный результат b1
CI №32 (48882504525): 96/96, TypeScript и аудит успешно. Проверки основаны на синтетических описаниях слоёв и заголовках PNG, не на настоящих художественных файлах. Техническая регистрация готова; загрузчик/декодер, визуальная композиция и восстановление скрытых зон остаются открытыми.

## Бриф художественного кандидата b2
Оригинальный дружелюбный антропоморфный медвежонок-объясняющий для детей 3–6 лет, полный рост, фронт 0°, нейтральная поза, руки свободно в стороны от тела, читаемые кисти, устойчивые пропорции, коричневый мягкий мех, мятно-зелёная футболка, синие брюки, тёмная обувь. Свет сверху слева, премиальная мягкая 2.5D светотень, натуральная мелкая фактура без визуального шума. Прозрачный фон, без текста и реквизита. Это предложение внешности на основе v4, не утверждённый канон; художественные пропорции могут отличаться, поэтому потребуется проверка и отдельная карта привязок. Цельная концепция не является набором cutout-слоёв.

## b2a: реальное разделение видимых пикселей

`node scripts/raster-cutout-pilot.mjs <concept.png> <new-output-dir>` — независимый офлайн инструмент, Node builtins, без новых зависимостей. Декодер ограничен noninterlaced RGBA8, 4 млн пикселей, 64 MiB входа, CRC, точным размером декомпрессии. Пять новых тестов CI №34, 101/101 всего. Скрипт использует фиксированные эвристические границы конкретного исходного рисунка, не универсальную сегментацию. На реальном исходнике 1122×1402 (SHA-256 `8becc248a39fba35800361bc4d7254b76a97e0729ca6c69862d4aa4d83435057`) получено 9 PNG: head_composite, torso, trousers, arm_l/r, hand_l/r, shoe_l/r; манифест, обратная сборка, исходник и код включены в отдельный ZIP чата. Все видимые RGBA и весь альфа-канал идентичны; полностью прозрачные RGB нормализованы в ноль. Проверка реальных пикселей выполнена в среде чата, не GitHub Actions: копии скриптов сверены по git blob, результат дополнительно проверен независимым декодером. Исходная иллюстрация сохранена в архиве без изменения метаданных; производные PNG кодируются заново.

`docs/bear-raster-visible-draft-manifest.json` фиксирует реальные границы и контрольные суммы. Бинарные ресурсы пока не в GitHub; прямой путь передачи не подтверждён. Технические точки привязки заданы в исходных пикселях, они предварительные и не совместимы автоматически с v4 (9 против 29 групп). Визуальный осмотр: голова включает лицо и уши, брюки обе ноги, видны прямые срезы плеч/запястий/обуви, слабые фоновые пиксели увеличивают bounding boxes. Нейтральная сборка не проверяет деформации, скрытые области не восстановлены. Далее b2b: решить перенос бинарных файлов, очистить альфа-шум в отдельной производной версии, улучшить контуры и дорисовать области соединений, разделить мимику и ноги, проверить новые привязки/движение. Канон и рендер не приняты.
