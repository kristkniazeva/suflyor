# ТЗ Terminus v24: посты из приложения «Между» → Корректор → карточка → публикация (23–24.12.2026)

Копия документа проекта `claude/TZ_Terminus_v24_posty_iz_prilozheniya_23-12`. Итоговое состояние на 24.12 — в `docs/KAK_RABOTAET.md`.

## Итоговые решения (24.12)

1. Пост правится в приложении → «текст готов» → Шеф проверяет Корректором → `wait_approval` → карточка Кристине и Ярославу (кнопки «Опубликовать / Править / Отложить»).
2. Публикация только после «Опубликовать» — в карточке (одобрение хэша хранится у Шефа в `app_card`, `approvedBy=telegram`) или в приложении (`items.approvedHash == hash`, `approvedBy=app`). Исключений нет.
3. Смена текста, `pubDate`, `pubTime`, `pubTz` или `tg` сбрасывает одобрение, пост снимается с очереди, приходит новая карточка; старые карточки закрываются.
4. «Править» → ссылка на приложение. «Отложить» → снять с очереди, `pubstatus.state=skipped` (для правки опубликованного — `sent` с причиной «правка отложена»).
5. Публикует @claudkrisbot (`PUBLISHER_BOT_TOKEN`) в `PUBLISHER_APP_CHANNEL` (основной канал) . Пустой `PUBLISHER_APP_CHANNEL` → посты из приложения никуда не идут (`stopped`).
6. Правка опубликованного → после одобрения `editMessageText` того же сообщения.
7. Время прошло больше чем на 90 минут → `stopped`, «время прошло, поставьте новое время в приложении»; в приложении есть «Выложить сейчас».
8. Пост удалён в приложении → снять с очереди; вышедший пост в канале не трогать.
9. Файловые строки с метками, которые есть в приложении, сами не публикуются.

## Доступ к базе

- Firestore, проект `mezhdu-app`, база `(default)`.
- Вход: учётка Шефа (адрес у Кристины), пароль в `.env` как `MEZHDU_SHEF_PASSWORD` (вписывает Кристина, в чат/логи не выводить).
- Токен: `POST https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=<apiKey из index.html>` → `idToken`.
- Чтение: `GET https://firestore.googleapis.com/v1/projects/mezhdu-app/databases/(default)/documents/items?pageSize=300`, листать по `nextPageToken`.
- Запись: только `PATCH .../documents/pubstatus/<id документа поста>`.

## Поля поста (`items`, `kind == "post"`)

| Поле | Что это |
|---|---|
| `title` | название |
| `html` | текст для Telegram в HTML (`<b> <i> <u> <s> <tg-spoiler> <blockquote> <a href>`, переносы `\n`), отправлять с `parse_mode=HTML` как есть |
| `speech` | текст без оформления (для Корректора) |
| `tg` | метка, например `tg_m3` |
| `word` | кодовое слово (может отсутствовать) |
| `pubDate`, `pubTime`, `pubTz` | `2026-12-26`, `20:30`, `Europe/Moscow` |
| `ready` | «текст готов» |
| `approvedHash` | хэш текста, одобренного в приложении |
| `reserve` | запас, не брать |

Хэш (как в приложении, djb2 по UTF-16, base36):

```python
def hash_str(s: str) -> str:
    h = 5381
    b = s.encode("utf-16-le")
    for i in range(0, len(b), 2):
        h = ((h << 5) + h + int.from_bytes(b[i:i+2], "little")) & 0xFFFFFFFF
    digits = "0123456789abcdefghijklmnopqrstuvwxyz"; out = ""
    while True:
        out = digits[h % 36] + out; h //= 36
        if h == 0: return out
```

## `pubstatus/<id>`

`state`: `checking` · `stopped` (+`reason`) · `wait_approval` · `queued` (+`publishAt`, `approvedBy`) · `sent` (+`link`, `messageId`, `sentAt`, `editedAt`, `reason`) · `skipped` · `failed` (+`reason`); `hash` — хэш проверенного текста.

## Цикл

Раз в 2 минуты: готовые посты → хэш → если изменился: `checking` → Корректор (rules.yml, слова периода, активность слова в @mezzdu_bot, теги и ≤4096 знаков) → `stopped` или `wait_approval` + карточка → после одобрения `queued` → публикация в срок → `sent`. Ошибки Telegram — по v16 п. 1.6, при `failed` одно сообщение Кристине. Идемпотентность `tg + pubDate`.

## Не делать

Не писать в `items` и `tasks`. Не публиковать без одобрения текущего хэша. Не менять `html`. Не выводить пароль и токены.
