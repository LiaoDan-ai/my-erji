<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="topbar-title">时间轴</text>
					<text class="topbar-sub">{{ entries.length }} 篇日记</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<view v-if="!entries.length" class="empty">
					<text class="empty-mark">📖</text>
					<text class="empty-title">还没有日记</text>
					<text class="empty-note">写第一篇，开始积累你的记录</text>
				</view>

				<view v-for="(group, gi) in groups" :key="gi" class="tl-group">
					<text class="tl-month">{{ group.month }}</text>
					<view v-for="e in group.list" :key="e.id" class="tl-item" @click="open(e)">
						<view class="tl-dot" :style="{ background: moodColor(e) }"></view>
						<view class="tl-body">
							<view class="tl-head">
								<text class="tl-title">{{ e.title || e.date }}</text>
								<text class="tl-date">{{ e.date.slice(5) }}</text>
							</view>
							<text v-if="e.reflection" class="tl-reflect">{{ e.reflection }}</text>
							<view v-if="(e.happy || []).length" class="tl-line">
								<text class="tl-tag is-happy">开心 {{ e.happy.length }}</text>
							</view>
							<view v-if="(e.unhappy || []).length" class="tl-line">
								<text class="tl-tag is-sad">不开心 {{ e.unhappy.length }}</text>
							</view>
							<view v-if="(e.improvements || []).length" class="tl-line">
								<text class="tl-tag is-imp">改进 {{ e.improvements.length }}</text>
							</view>
						</view>
					</view>
				</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>

		<view class="tabbar">
			<view v-for="t in TABS" :key="t.id" class="tabbar-item" :class="{ 'is-on': t.id === 'calendar' }"
				@click="go(t)">
				<text class="ico">{{ t.icon }}</text><text>{{ t.label }}</text>
			</view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import { MOOD_SCALE } from '../../utils/theme.js';
import { allEntries } from '../../utils/store.js';

/** 时间轴页 —— 对应 002 的 js/views/timeline.js */
export default {
	data() {
		return {
			entries: [],
			TABS: [
				{ id: 'today', label: '今日', icon: '📅', url: '/pages/today/today' },
				{ id: 'calendar', label: '日历', icon: '📆', url: '/pages/calendar/calendar' },
				{ id: 'insights', label: '回顾', icon: '📊', url: '/pages/insights/insights' },
				{ id: 'settings', label: '我的', icon: '⚙️', url: '/pages/settings/settings' },
			],
		};
	},
	computed: {
		groups() {
			const map = new Map();
			for (const e of this.entries) {
				const mk = e.date.slice(0, 7);
				if (!map.has(mk)) map.set(mk, []);
				map.get(mk).push(e);
			}
			return [...map.entries()].map(([month, list]) => ({ month, list }));
		},
	},
	async onShow() {
		this.entries = await allEntries().catch(() => []);
	},
	methods: {
		moodColor(e) {
			const sc = e.mood && e.mood.score;
			return (sc && MOOD_SCALE[sc]) || '#F1E8DC';
		},
		open(e) {
			uni.navigateTo({ url: '/pages/entry/entry?id=' + e.id });
		},
		go(t) {
			uni.reLaunch({ url: t.url });
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.tl-group { margin-bottom: $sp-4; }
.tl-month {
	display: block;
	font-size: $fs-sm;
	font-weight: 650;
	color: $ink-3;
	margin-bottom: $sp-2;
}
.tl-item {
	display: flex;
	gap: $sp-3;
	padding: $sp-3 0;
	border-bottom: 1px solid $rule-2;
}
.tl-dot {
	width: 20rpx;
	height: 20rpx;
	border-radius: 50%;
	flex: none;
	margin-top: 10rpx;
}
.tl-body { flex: 1; min-width: 0; }
.tl-head { display: flex; align-items: baseline; justify-content: space-between; gap: $sp-2; }
.tl-title { font-size: $fs-base; color: $ink; font-weight: 600; }
.tl-date { font-size: $fs-xs; color: $ink-4; flex: none; }
.tl-reflect {
	display: block;
	font-size: $fs-sm;
	color: $ink-3;
	margin-top: 4rpx;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
.tl-line { margin-top: 8rpx; display: flex; gap: $sp-1; flex-wrap: wrap; }
.tl-tag {
	font-size: $fs-xs;
	padding: 2rpx 12rpx;
	border-radius: $radius-pill;
}
.tl-tag.is-happy { background: $field-2; color: $amber-deep; }
.tl-tag.is-sad { background: $field-8; color: $rose; }
.tl-tag.is-imp { background: $purple-soft; color: $purple-deep; }
</style>
