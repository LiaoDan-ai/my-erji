<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="icon-btn" @click="back">‹</text>
					<text class="topbar-title">标签管理</text>
					<text class="topbar-sub">{{ tags.length }} 个标签</text>
				</view>
				<view class="topbar-r">
					<text class="icon-btn" @click="openRename">＋</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<view v-if="!tags.length" class="empty">
					<text class="empty-mark">🏷</text>
					<text class="empty-title">还没有标签</text>
					<text class="empty-note">在日记里用「标签」分区添加，或点右上角新建</text>
				</view>

				<view v-else class="chart-card">
					<view class="rows">
						<view v-for="t in tags" :key="t.name" class="row">
							<view class="row-main">
								<view class="row-title">
									<text class="chip-emoji">{{ t.emoji }}</text>
									<text>{{ t.name }}</text>
								</view>
								<view class="row-sub">用在 {{ t.count }} 篇日记</view>
							</view>
							<view class="row-value">{{ t.count }}</view>
							<view class="row-ops">
								<text class="link-btn" @click="openRename(t)">重命名</text>
								<text class="link-btn is-danger" @click="remove(t)">删除</text>
							</view>
						</view>
					</view>
				</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>

		<!-- 改名弹层 -->
		<view v-if="renaming" class="mask" @click="closeRename">
			<view class="sheet" @click.stop>
				<text class="sheet-title">重命名标签</text>
				<view class="emoji-row">
					<text v-for="e in EMOJIS" :key="e" class="emoji-btn" :class="{ 'is-on': emoji === e }"
						@click="emoji = e">{{ e }}</text>
				</view>
				<input class="input" v-model="name" placeholder="标签名称" />
				<view class="sheet-actions">
					<button class="btn btn-ghost btn-block" @click="closeRename">取消</button>
					<button class="btn btn-accent btn-block" @click="doRename">确定</button>
				</view>
			</view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import { allEntries, putEntry } from '../../utils/store.js';
import { composeTag, formatTag, tagCounts } from '../../utils/tags.js';
import { confirm, toast } from '../../utils/toast.js';

/** 标签管理 —— 对应 002 的 js/views/tags.js */
export default {
	data() {
		return {
			entries: [],
			renaming: false,
			oldTag: null,
			name: '',
			emoji: '',
			EMOJIS: ['💼', '🏠', '🌱', '💪', '💬', '📚', '💰', '💡', '😊', '🔥', '🌊', '🎯'],
		};
	},
	computed: {
		tags() {
			return tagCounts(this.entries);
		},
	},
	async onShow() {
		this.entries = await allEntries().catch(() => []);
	},
	methods: {
		back() { uni.navigateBack({ delta: 1, fail: () => uni.reLaunch({ url: '/pages/today/today' }) }); },

		openRename(t) {
			this.oldTag = t ? t.label : null;
			this.name = t ? t.name : '';
			this.emoji = t ? t.emoji : '';
			this.renaming = true;
		},
		closeRename() { this.renaming = false; },

		async doRename() {
			const clean = String(this.name || '').trim().replace(/^#/, '');
			if (!clean) { toast('给标签起个名字', 'warn'); return; }
			const next = composeTag(this.emoji, clean);
			if (this.oldTag) {
				for (const e of this.entries) {
					if (!(e.tags || []).includes(this.oldTag)) continue;
					e.tags = e.tags.map(t => (t === this.oldTag ? next : t));
					await putEntry(e);
				}
				toast('标签已改名');
			} else {
				// 新建：先在服务端建标签（用第一篇日记挂上）
				const target = this.entries[0];
				if (!target) { toast('还没有日记，无法新建标签', 'warn'); this.renaming = false; return; }
				target.tags = [...(target.tags || []), next];
				await putEntry(target);
				toast('标签已创建');
			}
			this.renaming = false;
			this.entries = await allEntries().catch(() => []);
		},

		async remove(t) {
			const ok = await confirm({
				title: `删除标签「${t.name}」？`,
				message: '日记正文不会受影响，只是这个标签会从所有日记上移除。',
				confirmLabel: '删除',
				danger: true,
			});
			if (!ok) return;
			for (const e of this.entries) {
				if (!(e.tags || []).includes(t.label)) continue;
				e.tags = e.tags.filter(x => x !== t.label);
				await putEntry(e);
			}
			toast('标签已删除');
			this.entries = await allEntries().catch(() => []);
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.row-ops { display: flex; gap: $sp-2; flex: none; }
.link-btn { font-size: $fs-sm; color: $purple-deep; }
.link-btn.is-danger { color: $critical; }
.chip-emoji { margin-right: 6rpx; }

.mask {
	position: fixed;
	left: 0; right: 0; top: 0; bottom: 0;
	background: rgba(29, 33, 41, .45);
	display: flex;
	align-items: flex-end;
	z-index: 100;
}
.sheet {
	width: 100%;
	background: $surface;
	border-radius: $radius-xl $radius-xl 0 0;
	padding: $sp-5;
	display: flex;
	flex-direction: column;
	gap: $sp-3;
}
.sheet-title { font-size: $fs-lg; font-weight: 650; color: $ink; }
.emoji-row { display: flex; flex-wrap: wrap; gap: $sp-2; }
.emoji-btn {
	width: 72rpx; height: 72rpx;
	border-radius: $radius;
	background: $field;
	display: flex; align-items: center; justify-content: center;
	font-size: 34rpx;
}
.emoji-btn.is-on { background: $field-3; }
.sheet-actions { display: flex; gap: $sp-2; margin-top: $sp-2; }
</style>
