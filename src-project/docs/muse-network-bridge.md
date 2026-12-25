# Muse Network connector + bridge protocol (Anthony ASI)

Status: **REVIEW PENDING** — Muse connector submitted Dec 24, 2026,
awaiting Muse review. Not approved, not connected. Connect unlocks only
after Muse approves the connector; no connection is faked before then.

Vice versa: ASI's public MCP connector stays live and unchanged at
`https://anthonyasi.com/api/connector/mcp` (alias `/api/mcp`), so Muse
can reach ASI while ASI's Muse Network card waits on review.

## Bridge protocol `asi-muse-bridge/1`

Every task/share starts `pending`. Only an explicit approve/deny moves
it. No task executes and nothing is shared without approval; approval
while Muse review is pending records readiness only
(`executed:false`, `shared:false`). Bridge items never carry secrets —
fields named like token/secret/password/apiKey/credential are rejected.
Items are per-instance (`durable:false`) until Muse approval seats a
durable store.

| Endpoint | What |
| --- | --- |
| `GET /api/muse-network/status` | Review-pending status, policy, counts |
| `POST /api/muse-network/connect` | `409 review-pending` until Muse approves |
| `POST /api/muse-network/tasks` `{kind:"task"\|"share", title, body?, from?, to?}` | Create pending item (`201`) |
| `GET /api/muse-network/tasks` | List bridge items |
| `POST /api/muse-network/tasks/:id/approve` | Pending → approved (not executed/shared) |
| `POST /api/muse-network/tasks/:id/deny` | Pending → denied |

The connector also appears in the catalog (`GET /api/connectors/all`,
`GET /api/connectors/muse-network`) with `status:"review-pending"`,
`statusLabel:"REVIEW PENDING"`, `connected:false`.
