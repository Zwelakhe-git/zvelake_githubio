These are the tools needed for building a microservice architecture. the files are taken from a project written in Go, and may contain variable content that needs to adapt according to the given project. it contains argocd, jenkins and a portal for creating services and saving them to the desired github repo.
the source project on these files uses local kurbenetes clusters.

Read the `README.md` in 'microblog-solo' for detailed information about the structure. for adapting fill the variables in the .env file with the right values.

This architecture can be imported to any project. simply copy the whole folder contents to your project, change the migrations in the db folder to suite your db schema.
This project was using rabbitmq, minio, so if you do not plan to use any of those `unfortunately you are gonna have to just ignore them because at the moment of writing this guide i did not know how to delete those items`. they are so intertwined in the bootstrap script such that if you do not understand most of it and simply want to start coding you can't make modifications that will guarantee they wont mess anything up.
This folder will function as a template on which to build your project. anything else that you add will be to adapt to your special case.