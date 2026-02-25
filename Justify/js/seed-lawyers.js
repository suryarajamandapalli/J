/**
 * seeds/seed-lawyers.js
 * Run this from a browser console on any page where fbAuth is available 
 * to populate the lawyer database for Phase 5 testing.
 */
async function seedLawyers() {
    if (!window.fbAuth) {
        console.error("Firebase not initialized.");
        return;
    }

    const { db, collection, addDoc } = window.fbAuth;
    const lawyersRef = collection(db, "lawyers");

    const sampleLawyers = [
        {
            name: "Adv. Rajesh Kumar",
            specialty: "Property Law",
            district: "Hyderabad",
            experience: "15 Years",
            rating: 4.9,
            bio: "Specialist in registration disputes and TPA 1882 compliance.",
            contact: "+91 98XXX XXXXX"
        },
        {
            name: "Adv. Sangeeta Rao",
            specialty: "Civil Litigation",
            district: "Pune",
            experience: "12 Years",
            rating: 4.8,
            bio: "Expert in civil suits, property partitions, and contract law.",
            contact: "+91 97XXX XXXXX"
        },
        {
            name: "Adv. Amit Singh",
            specialty: "Criminal Defense",
            district: "Hyderabad",
            experience: "10 Years",
            rating: 4.7,
            bio: "IPC and CrPC specialist with focus on high-stakes litigation.",
            contact: "+91 96XXX XXXXX"
        },
        {
            name: "Adv. Priya Sharma",
            specialty: "Property Law",
            district: "Delhi",
            experience: "18 Years",
            rating: 5.0,
            bio: "Leading expert in RERA and property transfer regulations.",
            contact: "+91 95XXX XXXXX"
        }
    ];

    console.log("Seeding lawyers...");
    for (const lawyer of sampleLawyers) {
        try {
            const docRef = await addDoc(lawyersRef, lawyer);
            console.log("Added Lawyer:", lawyer.name, "ID:", docRef.id);
        } catch (e) {
            console.error("Error adding lawyer:", e);
        }
    }
    console.log("Seeding complete.");
}

// Attach to window for easy calling
window.seedLawyers = seedLawyers;
