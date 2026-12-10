

import IndexDB, { DATABASE_VERSION } from "../config/indexdb.js";

export default class SubjectService extends IndexDB {

    static async addSubject(semester, name) {
        const subjectName = typeof name === "string" ? name.trim() : "";
        if (!subjectName) throw new TypeError("Subject name is required");

        return new Promise((resolve, reject) => {
            const req = indexedDB.open("studyVault", DATABASE_VERSION);
            req.onerror = () => reject(req.error || new Error("Unable to open the study vault"));
            req.onsuccess = () => {
                const db = req.result;
                let tx;

                try {
                    tx = db.transaction("subject", "readwrite");
                } catch (error) {
                    db.close();
                    reject(error);
                    return;
                }

                const payload = {
                    semester,
                    name: subjectName,
                    units: [],
                };
                const addRequest = tx.objectStore("subject").add(payload);
                let subjectId;

                addRequest.onsuccess = () => {
                    subjectId = addRequest.result;
                };
                addRequest.onerror = () => reject(addRequest.error || new Error("Unable to add subject"));
                tx.oncomplete = () => {
                    db.close();
                    resolve({ ...payload, id: subjectId });
                };
                tx.onerror = () => reject(tx.error || new Error("Unable to add subject"));
                tx.onabort = () => reject(tx.error || new Error("Subject creation was aborted"));
            };
        });
    }


    static async deleteSubject(subjectname) {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open("studyVault", DATABASE_VERSION);

            req.onerror = () => reject(req.error);
            req.onsuccess = () => {
                const db = req.result;
                let tx;

                try {
                    tx = db.transaction("subject", "readwrite");
                } catch (error) {
                    db.close();
                    reject(error);
                    return;
                }

                const store = tx.objectStore("subject");
                const getReq = store.index("by_name").getKey(subjectname);
                let deleted = false;

                getReq.onsuccess = () => {
                    if (getReq.result !== undefined) {
                        deleted = true;
                        store.delete(getReq.result);
                    }
                };
                getReq.onerror = () => reject(getReq.error);
                tx.oncomplete = () => {
                    db.close();
                    if (deleted) resolve(true);
                    else reject(new Error(`Subject "${subjectname}" not found`));
                };
                tx.onabort = () => {
                    db.close();
                    reject(tx.error);
                };
            };
        });
    }

    static async deleteUnit(subjectname, number) {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open("studyVault", DATABASE_VERSION);

            req.onerror = () => reject(req.error);
            req.onsuccess = () => {
                const db = req.result;
                const tx = db.transaction("subject", "readonly");
                const store = tx.objectStore("subject");
                const res = store.index("by_name").get(subjectname);

                res.onsuccess = () => {
                    const subject = res.result;
                    if (!subject) {
                        db.close();
                        reject(new Error(`Subject "${subjectname}" not found`));
                        return;
                    }

                    const unit = subject.units.find((item) => item.number === number);
                    if (!unit) {
                        db.close();
                        reject(new Error(`Unit "${number}" not found`));
                        return;
                    }

                    const files = Array.isArray(unit.files)
                        ? unit.files
                        : unit.file ? [unit.file] : [];

                    tx.oncomplete = async () => {
                        db.close();
                        try {
                            for (const file of files) {
                                await this.deleteFile(file);
                            }

                            const updateReq = indexedDB.open("studyVault", DATABASE_VERSION);
                            updateReq.onerror = () => reject(updateReq.error);
                            updateReq.onsuccess = () => {
                                const updateDb = updateReq.result;
                                const updateTx = updateDb.transaction("subject", "readwrite");
                                const updateStore = updateTx.objectStore("subject");
                                const subjectReq = updateStore.index("by_name").get(subjectname);

                                subjectReq.onsuccess = () => {
                                    const currentSubject = subjectReq.result;
                                    if (!currentSubject) {
                                        updateDb.close();
                                        reject(new Error(`Subject "${subjectname}" not found`));
                                        return;
                                    }
                                    currentSubject.units = currentSubject.units.filter(
                                        (item) => item.number !== number
                                    );
                                    updateStore.put(currentSubject);
                                };
                                subjectReq.onerror = () => reject(subjectReq.error);
                                updateTx.oncomplete = () => {
                                    updateDb.close();
                                    resolve(true);
                                };
                                updateTx.onabort = () => {
                                    updateDb.close();
                                    reject(updateTx.error);
                                };
                            };
                        } catch (error) {
                            reject(error);
                        }
                    };
                };

                res.onerror = () => reject(res.error);
                tx.onabort = () => {
                    db.close();
                    reject(tx.error);
                };
            };
        });
    }

    static async addUnit(subjectname, title, number) {
        const subjectName = typeof subjectname === "string" ? subjectname.trim() : "";
        const unitTitle = typeof title === "string" ? title.trim() : "";
        if (!subjectName || !unitTitle || !Number.isFinite(number)) {
            throw new TypeError("Subject, unit title, and a valid unit number are required");
        }

        return new Promise((resolve, reject) => {
            const req = indexedDB.open("studyVault", DATABASE_VERSION);
            req.onerror = () => reject(req.error || new Error("Unable to open the study vault"));
            req.onsuccess = () => {
                const db = req.result;
                let tx;

                try {
                    tx = db.transaction("subject", "readwrite");
                } catch (error) {
                    db.close();
                    reject(error);
                    return;
                }

                const store = tx.objectStore("subject");
                const subjectRequest = store.index("by_name").get(subjectName);
                let updatedSubject = null;

                subjectRequest.onsuccess = () => {
                    const subject = subjectRequest.result;
                    if (!subject) return;

                    updatedSubject = {
                        ...subject,
                        units: [...(Array.isArray(subject.units) ? subject.units : []), {
                            title: unitTitle,
                            number,
                        }],
                    };
                    const updateRequest = store.put(updatedSubject);
                    updateRequest.onerror = () => reject(updateRequest.error || new Error("Unable to add unit"));
                };
                subjectRequest.onerror = () => reject(subjectRequest.error || new Error("Unable to find subject"));
                tx.oncomplete = () => {
                    db.close();
                    if (updatedSubject) resolve(updatedSubject);
                    else reject(new Error(`Subject "${subjectName}" not found`));
                };
                tx.onerror = () => reject(tx.error || new Error("Unable to add unit"));
                tx.onabort = () => reject(tx.error || new Error("Unit creation was aborted"));
            };
        });
    }
    static async createSubAndUnitSync(dfiles) {
        const records = (Array.isArray(dfiles) ? dfiles : [])
            .map((file) => file.appProperties)
            .filter((record) => record?.subject && record?.unit);
        const uniqueRecords = [...new Map(
            records.map((record) => [
                `${record.semester}|${record.subject}|${record.unit}`,
                record,
            ]),
        ).values()];
        const subjects = await this.getAllSubjects();

        for (const record of uniqueRecords) {
            let subject = subjects.find((item) => item.name === record.subject);
            if (!subject) {
                subject = await this.addSubject(record.semester, record.subject);
                subjects.push(subject);
            }

            const unitTitle = String(record.unit);
            const unitNumber = Number(record.unit);
            const subjectUnits = Array.isArray(subject.units) ? subject.units : [];
            if (!subjectUnits.some((unit) => unit.title === unitTitle || unit.number === unitNumber)) {
                const updatedSubject = await this.addUnit(subject.name, unitTitle, unitNumber);
                subject.units = updatedSubject.units;
            }
        }

        return subjects
    }



    static async getAllSubjects() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open("studyVault", DATABASE_VERSION);

            req.onerror = () => reject(req.error);
            req.onsuccess = () => {
                const db = req.result;
                let tx;

                try {
                    tx = db.transaction("subject", "readonly");
                } catch (error) {
                    db.close();
                    reject(error);
                    return;
                }

                const res = tx.objectStore("subject").getAll();
                res.onsuccess = () => resolve(res.result);
                res.onerror = () => reject(res.error);
                tx.oncomplete = () => db.close();
                tx.onabort = () => {
                    db.close();
                    reject(tx.error);
                };
            };
        });
    }



}