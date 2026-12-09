import type { FirebaseApp } from 'firebase/app';
import type { Auth, GoogleAuthProvider } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

export declare const app: FirebaseApp;
export declare const auth: Auth;
export declare const googleProvider: GoogleAuthProvider;
export declare const db: Firestore;
export declare const firebaseProjectId: string;
export declare const firestoreDatabaseId: string;
export declare function testConnection(): Promise<void>;
