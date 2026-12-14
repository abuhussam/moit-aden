# Static inventory (not browser measured)
Base: c0432ca9cf03e66c24a0e3446e87c84309e9dce9

| Key / store | Role / observed writer | Policy |
|---|---|---|
| moit_aden_last_saved_report_v2 | saveReportInternally: full active report | protect |
| moit_v567_scoped_draft_v1_* | persistScopedDraft, scope and writer | protect |
| moit_aden_saved_history_v1 | manual history max 25 | protect unique history |
| MOIT_DIR_AUTODRAFT_V40 | legacy draft | protect |
| moit_aden_radar_reference_v1_* | previous-price reference | protect until consumer audit |
| moit_aden_custom_gas_agents_v1 | local agent map | protect until reviewed |
| moit_aden_offline_outbox_v1 / MOIT_Durable_Outbox_v548 | queue pointer / durable queue | protect |
| MOIT_Evidence_Pending_v1 | evidence recovery | protect |
| moit-gas-agent-district-v2 | agent jobs and legacy offers | protect |
| moit_v567_current_draft | session pointer | not durable itself |

Actual bytes, counts, origin shared quota, all other keys and cache pins remain NOT_RUN. No deletion or migration.
