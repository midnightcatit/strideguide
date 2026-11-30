# Limit the rebuild remedy to the weeks it replaces

From CodeRabbit on PR #362 (functional finding, comment
[4740301244](https://github.com/midnightcatit/strideguide/pull/362#discussion_r4740301244)).

**Finding.** The research note says an admin rebuild "would clear the stale shape"
of the stored plan, but `rebuildUserPlanFromWeekOne` in `apps/api/src/routes/admin.ts`
keeps the stored week one untouched. If the unchosen run days or the four-day gap
fall in week one, the rebuild leaves them in place. The note should confirm which
weeks hold the stale days and not present the rebuild as a complete fix.

**Why deferred.** The note is a research deliverable; the correction is wording,
and confirming the exact stored weeks needs a read of the production plan that the
note no longer quotes (the personal data was removed from it).

**Pick it up when.** The research notes are next revised, or when the admin rebuild
is next changed.
