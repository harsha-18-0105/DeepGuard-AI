
/* DeepGuard AI - Account-wise Frontend History */

const UserHistory = {
    getStorageKey() {
        const user = Auth.getUser();

        if (!user || user.id == null) {
            throw new Error("Please login first.");
        }

        return `deepguard_history_${user.id}`;
    },

    getAll() {
        try {
            return JSON.parse(
                localStorage.getItem(this.getStorageKey()) || "[]"
            );
        } catch (error) {
            console.error("History loading error:", error);
            return [];
        }
    },

    save(record) {
        const history = this.getAll();

        const savedRecord = {
            ...record,
            frontend_user_id: Auth.getUser().id,
            frontend_saved_at: new Date().toISOString()
        };

        history.unshift(savedRecord);

        localStorage.setItem(
            this.getStorageKey(),
            JSON.stringify(history)
        );

        return savedRecord;
    }
};
