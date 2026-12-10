<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="topbar-title">回顾</text>
					<text class="topbar-sub">连续 {{ streak.current }} 天</text>
				</view>
				<view class="topbar-r">
					<view class="segmented">
						<text v-for="g in GRANS" :key="g.id" class="chip-btn" :class="{ 'is-on': gran === g.id }"
							@click="setGran(g.id)">{{ g.label }}</text>
					</view>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<!-- 心情趋势 -->
				<view class="chart-card">
					<view class="chart-head">
						<view>
							<text class="chart-title">心情趋势</text>
							<text class="chart-sub">按{{ granLabel }} · 只统计已完成的日记</text>
						</view>
					</view>
					<line-chart :points="series" :y-min="1" :y-max="5" :y-step="1"
						:height="220" />
				</view>

				<!-- 心情分布 -->
				<view class="chart-card">
					<view class="chart-head">
						<view>
							<text class="chart-title">心情分布</text>
							<text class="chart-sub">{{ mood.count }} 天有心情记录</text>
						</view>
					</view>
					<segmented-bar :segments="moodSegments" empty-text="还没有心情记录" />
				</view>

				<!-- 标签词频 -->
				<view class="chart-card">
					<view class="chart-head">
						<view>
							<text class="chart-title">标签词频</text>
							<text class="chart-sub">这段时间你把注意力放在了什么上</text>
						</view>
					</view>
					<ranked-bars :items="tagItems" unit="次" empty-text="还没有标签数据" />
				</view>

				<!-- 本周概览 -->
				<view class="chart-card">
					<view class="chart-head">
						<view><text class="chart-title">本周概览</text></view>
					</view>
					<view class="stat-row">
						<view class="tile">
							<text class="tile-label">记录天数</text>
							<view class="tile-value"><text>{{ week.days }}</text><text class="tile-unit">/ 7</text></view>
						</view>
						<view class="tile">
							<text class="tile-label">心情均值</text>
							<view class="tile-value"><text>{{ week.avgMood }}</text><text class="tile-unit">/ 5</text></view>
						</view>
						<view class="tile">
							<text class="tile-label">开心的事</text>
							<view class="tile-value"><text>{{ week.happyTotal }}</text><text class="tile-unit">件</text></view>
						</view>
						<view class="tile">
							<text class="tile-label">改进进行中</text>
							<view class="tile-value"><text>{{ week.doingCount }}</text><text class="tile-unit">项</text></view>
						</view>
					</view>
				</view>

				<!-- 入口 -->
				<view class="chart-card">
					<view class="rows">
						<view v-for="r in rows" :key="r.label" class="row" @click="go(r)">
							<view class="row-main"><view class="row-title">{{ r.label }}</view></view>
							<view class="row-value">{{ r.value }}</view>
						</view>
					</view>
				</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>

		<view class="tabbar">
			<view v-for="t in TABS" :key="t.id" class="tabbar-item" :class="{ 'is-on': t.id === 'insights' }"
				@click="goTab(t)">
				<text class="ico">{{ t.icon }}</text><text>{{ t.label }}</text>
			</view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import {
	computeStreak, moodSeries, moodStats, tagFreq, weekReport, weeksWithEntries, allImprovements,
} from '../../utils/analytics.js';
import { MOOD_SCALE } from '../../utils/theme.js';
import { allEntries } from '../../utils/store.js';
import { addDays, startOfWeek, todayStr } from '../../utils/util.js';

/** 回顾页 —— 对应 002 的 js/views/insights.js */
export default {
	data() {
		return {
			entries: [],
			gran: 'day',
			GRANS: [
				{ id: 'day', label: '按日' },
				{ id: 'week', label: '按周' },
				{ id: 'month', label: '按月' },
			],
			TABS: [
				{ id: 'today', label: '今日', icon: '📅', url: '/pages/today/today' },
				{ id: 'calendar', label: '日历', icon: '📆', url: '/pages/calendar/calendar' },
				{ id: 'insights', label: '回顾', icon: '📊', url: '/pages/insights/insights' },
				{ id: 'settings', label: '我的', icon: '⚙️', url: '/pages/settings/settings' },
			],
		};
	},
	computed: {
		granLabel() {
			return { day: '日', week: '周', month: '月' }[this.gran];
		},
		streak() {
			return computeStreak(this.entries);
		},
		range() {
			const to = todayStr();
			const from = this.gran === 'month' ? addDays(to, -180) : addDays(to, -30);
			return { from, to };
		},
		slice() {
			const { from, to } = this.range;
			return this.entries.filter(e => e.date >= from && e.date <= to);
		},
		series() {
			const { from, to } = this.range;
			return moodSeries(this.slice, from, to, this.gran);
		},
		mood() {
			return moodStats(this.slice);
		},
		moodSegments() {
			return [5, 4, 3, 2, 1].map(s => ({
				label: { 5: '很好', 4: '不错', 3: '一般', 2: '低落', 1: '很差' }[s],
				value: this.mood.dist[s] || 0,
				color: MOOD_SCALE[s],
			}));
		},
		tagItems() {
			return tagFreq(this.slice).map(t => ({ label: t.label, value: t.value }));
		},
		week() {
			const w = weekReport(this.entries, startOfWeek(todayStr()));
			const imps = allImprovements(this.entries);
			return {
				days: w.days,
				avgMood: w.avgMood != null ? w.avgMood.toFixed(1) : '—',
				happyTotal: w.happyTotal,
				doingCount: imps.filter(i => i.status === 'doing').length,
			};
		},
		rows() {
			const weeks = weeksWithEntries(this.entries);
			const imps = allImprovements(this.entries);
			const out = [];
			if (weeks.length) {
				out.push({
					label: '本周周报',
					value: weeks[0].slice(5).replace('-', '/') + ' - ' + addDays(weeks[0], 6).slice(5).replace('-', '/'),
					url: '/pages/report/report?week=' + weeks[0],
				});
			}
			out.push({
				label: '改进看板',
				value: imps.filter(i => i.status !== 'done').length + ' 项待跟进',
				url: '/pages/improvements/improvements',
			});
			out.push({
				label: '成就与连续记录',
				value: '连续 ' + this.streak.current + ' 天',
				url: '/pages/achievements/achievements',
			});
			out.push({ label: '标签管理', value: '管理', url: '/pages/tags/tags' });
			return out;
		},
	},
	async onShow() {
		this.entries = await allEntries().catch(() => []);
	},
	methods: {
		setGran(g) { this.gran = g; },
		go(r) { uni.navigateTo({ url: r.url }); },
		goTab(t) { uni.reLaunch({ url: t.url }); },
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';
</style>
