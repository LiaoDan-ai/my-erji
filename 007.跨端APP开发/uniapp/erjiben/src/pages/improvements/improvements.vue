<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="topbar-title">改进看板</text>
					<text class="topbar-sub">{{ total }} 项 · 关闭率 {{ closureRate }}%</text>
				</view>
				<view class="topbar-r">
					<text class="icon-btn" @click="toggleOverdue">{{ onlyOverdue ? '看全部' : '只看逾期' }}</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<view v-if="overdueCount" class="notice is-warn">
					<text class="notice-text">{{ overdueCount }} 项逾期了</text>
				</view>

				<view v-for="col in COLS" :key="col.key" class="board-col">
					<view class="board-col-head">
						<text class="board-col-title">{{ col.title }}</text>
						<text class="board-col-count">{{ col.items.length }}</text>
					</view>
					<view v-if="!col.items.length" class="board-empty">这里是空的</view>
					<view v-for="it in col.items" :key="it.id" class="board-item" :class="{ 'is-overdue': it.overdue }"
						@click="open(it)">
						<text class="board-item-text">{{ it.content }}</text>
						<view class="board-item-meta">
							<text class="board-item-date" v-if="it.dueDate">{{ it.dueDate.slice(5) }}</text>
							<text class="board-item-date is-overdue" v-if="it.overdue">逾期</text>
						</view>
					</view>
				</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import { allImprovements, overdueItems } from '../../utils/analytics.js';
import { allEntries } from '../../utils/store.js';
import { todayStr } from '../../utils/util.js';

/** 改进看板 —— 对应 002 的 js/views/improvements.js（三列 + 逾期 + 关闭率） */
export default {
	data() {
		return {
			items: [],
			onlyOverdue: false,
			COLS: [
				{ key: 'todo', title: '待改进' },
				{ key: 'doing', title: '进行中' },
				{ key: 'done', title: '已改进' },
			],
		};
	},
	computed: {
		total() { return this.items.length; },
		doneCount() { return this.items.filter(i => i.status === 'done').length; },
		closureRate() {
			return this.total ? Math.round((this.doneCount / this.total) * 100) : 0;
		},
		overdueCount() { return this.items.filter(i => i.overdue).length; },
	},
	async onShow() {
		const entries = await allEntries().catch(() => []);
		const today = todayStr();
		let items = allImprovements(entries).map(i => ({
			...i,
			overdue: i.status !== 'done' && !!i.dueDate && i.dueDate < today,
		}));
		if (this.onlyOverdue) items = items.filter(i => i.overdue);
		this.items = items;
		for (const col of this.COLS) {
			col.items = items.filter(i => i.status === col.key);
		}
	},
	methods: {
		toggleOverdue() { this.onlyOverdue = !this.onlyOverdue; this.onShow(); },
		open(it) {
			uni.reLaunch({ url: '/pages/today/today?date=' + it.date });
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.board-col {
	background: $surface;
	border-radius: $radius-lg;
	padding: $sp-4;
	margin-bottom: $sp-3;
	box-shadow: $lift-1;
}
.board-col-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: $sp-3;
}
.board-col-title { font-size: $fs-md; font-weight: 650; }
.board-col-count {
	font-size: $fs-sm;
	color: $ink-3;
	background: $field-2;
	padding: 2rpx 14rpx;
	border-radius: $radius-pill;
}
.board-empty { font-size: $fs-sm; color: $ink-4; padding: $sp-3 0; }
.board-item {
	padding: $sp-3;
	border-radius: $radius;
	margin-bottom: $sp-2;
	background: $col-todo-bg;
}
.board-item.is-overdue { background: $banner-bg; }
.board-item-text { font-size: $fs-base; color: $ink; line-height: 1.6; }
.board-item-meta { display: flex; gap: $sp-2; margin-top: 6rpx; }
.board-item-date { font-size: $fs-xs; color: $ink-4; }
.board-item-date.is-overdue { color: $banner-ink; font-weight: 600; }
.notice-text { flex: 1; }
</style>
