<script lang="ts" setup>
import { useTitle } from '@vueuse/core'
import { onMounted } from 'vue'
import { PageFrame } from '@/widgets/ui'
import { AppButton, EventNote, SkeletonLoader, StatusPanel } from '@/shared/ui'
import {
  auditActionLabel,
  auditResult,
  auditTime,
  isAuditFailure,
  isAuditRoute,
  useAuditExport,
  useAuditLog
} from '../../lib'

// Who did what on this server (#6772): sign-ins, sign-outs, deletions and
// other changes, newest first. Admins only; the server keeps 90 days.

useTitle('Audit log | Buggregator')

const { state, error, rows, hasMore, loadingMore, moreError, load, loadMore, fetchAll } = useAuditLog()
const { saving, saveError, save } = useAuditExport(fetchAll)

onMounted(load)
</script>

<template>
  <PageFrame title="Audit log">
    <template #controls>
      <AppButton
        v-if="state === 'ready' && rows.length"
        icon="download"
        title="Save as CSV"
        :busy="saving"
        :disabled="saving"
        data-test="audit-save"
        @click="save"
      >
        <span class="header-word">Save as CSV</span>
      </AppButton>
    </template>

    <div class="audit-page">
      <p
        v-if="state === 'loading' || rows.length"
        class="audit-page__intro"
      >
        Who signed in and what they changed, newest first. Kept for 90 days, seen by admins only.
      </p>
      <EventNote
        v-if="saveError"
        tone="err"
        role="alert"
      >
        Could not save the log: {{ saveError }}
      </EventNote>

      <SkeletonLoader
        v-if="state === 'loading'"
        variant="card"
        :rows="6"
        aria-label="Loading the audit log"
      />
      <StatusPanel
        v-else-if="state === 'forbidden'"
        title="Only admins can see the audit log"
        text="Ask the person who runs this server to add your email to auth.admin_emails."
        data-test="audit-forbidden"
      />
      <StatusPanel
        v-else-if="state === 'error'"
        tone="error"
        title="Could not load the audit log"
        :text="error"
        action-label="Try again"
        @action="load"
      />
      <StatusPanel
        v-else-if="!rows.length"
        title="Nothing recorded yet"
        text="Sign-ins and changes show up here as they happen."
        data-test="audit-empty"
      />
      <template v-else>
        <div class="audit-page__card">
          <table class="audit-page__table">
            <caption class="sr-only">
              Audit log, newest first
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  Time
                </th>
                <th scope="col">
                  Who
                </th>
                <th scope="col">
                  What
                </th>
                <th scope="col">
                  Result
                </th>
                <th scope="col">
                  Address
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in rows"
                :key="row.id"
                data-test="audit-row"
              >
                <td class="audit-page__time">
                  <time
                    :datetime="row.at"
                    :title="row.at"
                  >{{ auditTime(row.at) }}</time>
                </td>
                <td class="audit-page__who">
                  {{ row.user || 'guest' }}
                </td>
                <td class="audit-page__action">
                  <span :class="{ 'audit-page__route': isAuditRoute(row.action) }">{{
                    auditActionLabel(row.action)
                  }}</span>
                  <span
                    v-if="row.target"
                    class="audit-page__target"
                  >{{ row.target }}</span>
                </td>
                <td>
                  <span
                    class="audit-page__status"
                    :class="{ 'audit-page__status--failed': isAuditFailure(row) }"
                    :title="`The server answered ${row.status}`"
                  >{{ auditResult(row) }}</span>
                </td>
                <td class="audit-page__ip">
                  {{ row.ip }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div
          v-if="hasMore || moreError"
          class="audit-page__more"
        >
          <p
            v-if="moreError"
            class="audit-page__more-error"
            role="alert"
          >
            Could not load older entries: {{ moreError }}
          </p>
          <AppButton
            :disabled="loadingMore"
            @click="loadMore"
          >
            {{ loadingMore ? 'Loading…' : moreError ? 'Try again' : 'Show older' }}
          </AppButton>
        </div>
      </template>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
.audit-page {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  padding: 16px clamp(12px, 2%, 24px) 48px;
  color: var(--text);
  font-size: 13px;
}

.audit-page__intro {
  color: var(--text-2);
}

.audit-page__card {
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  overflow-x: auto;
  background: var(--card);
}

.audit-page__table {
  width: 100%;
  text-align: left;

  th {
    padding: 8px 14px;
    color: var(--text-3);
    font-size: 12px;
    font-weight: 500;
  }

  td {
    padding: 8px 14px;
    border-top: 1px solid var(--edge);
    vertical-align: baseline;
  }
}

.audit-page__time,
.audit-page__ip {
  color: var(--text-3);
  white-space: nowrap;
}

.audit-page__who {
  overflow-wrap: anywhere;
}

.audit-page__target {
  margin-left: 8px;
  color: var(--text-3);
  overflow-wrap: anywhere;
}

.audit-page__route,
.audit-page__ip {
  @apply font-mono;

  font-size: 12px;
}

.audit-page__route {
  overflow-wrap: anywhere;
}

.audit-page__status {
  padding: 1px 7px;
  border-radius: 5px;
  background: var(--ok-bg);
  color: var(--ok);
  font-size: 12px;
  font-weight: 500;
}

.audit-page__status--failed {
  background: var(--err-bg);
  color: var(--err);
}

.audit-page__more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.audit-page__more-error {
  color: var(--err);
}

/* Phone: each record is a few lines; the row of names is not needed. */
@media (max-width: 639px) {
  .audit-page__table {
    display: block;

    thead {
      @apply sr-only;
    }

    tbody {
      display: block;
    }

    tr {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      padding: 10px 14px;
    }

    tbody tr + tr {
      border-top: 1px solid var(--edge);
    }

    td {
      padding: 0;
      border: 0;
    }

    .audit-page__action {
      width: 100%;
    }
  }
}
</style>
