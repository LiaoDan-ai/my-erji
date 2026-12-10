<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="icon-btn" @click="back">‹</text>
					<text class="topbar-title">本周周报</text>
					<text class="topbar-sub">{{ weekLabel }}</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<view class="chart-card">
					<view class="stat-row">
						<view class="tile">
							<text class="tile-label">记录天数</text>
							<view class="tile-value"><text>{{ w.days }}</text><text class="tile-unit">/ 7</text></view>
						</view>
						<view class="tile">
							<text class="tile-label">心情均值</text>
							<view class="tile-value"><text>{{ w.avgMoodText }}</text><text class="tile-unit">/ 5</text></view>
						</view>
						<view class="tile">
							<text class="tile-label">改进完成率</text>
							<view class="tile-value"><text>{{ w.closureRateText }}</text><text class="tile-unit">%</text></view>
						</view>
					</view>
				</view>

				<view class="block" data-accent="happy">
					<view class="block-head">
						<text class="block-title">开心的事</text>
						<text class="block-note">{{ w.happyTotal }} 件</text>
					</view>
					<view v-for="(h, i) in w.happy" :key="i" class="line">
						<text class="item-bullet">·</text>
						<text class="item-text">{{ h.text }}</text>
						<text class="row-date">{{ h.date.slice(5) }}</text>
					</view>
					<text class="hint" v-if="!w.happy.length">这周还没有开心的事</text>
				</view>

				<view class="block" data-accent="unhappy">
					<view class="block-head">
						<text class="block-title">不开心的事</text>
						<text class="block-note">{{ w.unhappyTotal }} 件</text>
					</view>
					<view v-for="(u, i) in w.unhappy" :key="i" class="line">
						<text class="item-bullet">·</text>
						<text class="item-text">{{ u.text }}</text>
						<text class="row-date">{{ u.date.slice(5) }}</text>
					</view>
					<text class="hint" v-if="!w.unhappy.length">这周没有不开心的事</text>
				</view>

				<view class="block" data-accent="improve">
					<view class="block-head">
						<text class="block-title">改进</text>
						<text class="block-note">{{ w.improvements.length }} 项</text>
					</view>
					<view v-for="(imp, i) in w.improvements" :key="i" class="line">
						<text class="imp-mark" :class="{ 'is-done': imp.status === 'done' }">
							{{ imp.status === 'done' ? '✓' : '○' }}
						</text>
						<text class="item-text" :class="{ 'is-done': imp.status === 'done' }">{{ imp.content }}</text>
					</view>
					<text class="hint" v-if="!w.improvements.length">这周没有改进项</text>
				</view>

				<view class="block" data-accent="gain">
					<view class="block-head">
						<text class="block-title">收获</text>
						<text class="block-note">{{ w.gainsTotal }} 条</text>
					</view>
					<view v-for="(g, i) in w.gains" :key="i" class="line">
						<text class="item-bullet">·</text>
						<text class="item-text">{{ g.text }}</text>
						<text class="row-date">{{ g.date.slice(5) }}</text>
					</view>
					<text class="hint" v-if="!w.gains.length">这周还没有收获</text>
				</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import { allImprovements, weekReport } from '../../utils/analytics.js';
import { allEntries } from '../../utils/store.js';
import { addDays, startOfWeek, todayStr } from '../../utils/util.js';

/** 周报页 —— 对应 002 的 js/views/report.js */
export default {
	data() {
		return { entries: [], weekStart: '' };
	},
	computed: {
		weekLabel() {
			if (!this.weekStart) return '';
			return this.weekStart.slice(5).replace('-', '/') + ' - ' + addDays(this.weekStart, 6).slice(5).replace('-', '/');
		},
		w() {
			const r = weekReport(this.entries, this.weekStart || startOfWeek(todayStr()));
			return {
				days: r.days,
				avgMoodText: r.avgMood != null ? r.avgMood.toFixed(1) : '—',
				closureRateText: r.closureRate != null ? Math.round(r.closureRate * 100) : '—',
				happy: r.happy, unhappy: r.unhappy, gains: r.gains,
				happyTotal: r.happyTotal, unhappyTotal: r.unhappyTotal, gainsTotal: r.gainsTotal,
				improvements: allImprovements(this.entries).filter(i => {
					return i.date >= this.weekStart && i.date <= addDays(this.weekStart, 6);
				}),
			};
		},
	},
	async onLoad(query) {
		this.weekStart = (query && query.week) || startOfWeek(todayStr());
		this.entries = await allEntries().catch(() => []);
	},
	methods: {
		back() { uni.navigateBack({ delta: 1, fail: () => uni.reLaunch({ url: '/pages/insights/insights' }) }); },
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.line { display: flex; align-items: baseline; gap: $sp-2; margin-bottom: $sp-2; }
.item-bullet { color: $ink-3; flex: none; }
.item-text { flex: 1; font-size: $fs-base; color: $ink-2; line-height: 1.7; }
.item-text.is-done { text-decoration: line-through; color: $ink-4; }
.row-date { font-size: $fs-xs; color: $ink-4; flex: none; }
.imp-mark { color: $ink-4; flex: none; }
</style>
